// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";

import type {
  RepairPixiKeyDoorQuestResult,
  SendPixiChattyMessageResult,
} from "@/app/(app)/games/[id]/actions";
import { createDefaultGameDocument } from "@/lib/game-engine/defaultDocument";
import type { GameDocument } from "@/lib/game-engine/types";
import { buildStarterPromptCreationOutcome } from "@/lib/starter-prompts/starterGeneration";

import { PixiChattyPanel } from "./PixiChattyPanel";

const actionMocks = vi.hoisted(() => ({
  acceptPixiChattyImagePreview: vi.fn(),
  generatePixiChattyImagePreview: vi.fn(),
  rejectPixiChattyImagePreview: vi.fn(),
  repairPixiKeyDoorQuest: vi.fn(),
  sendPixiChattyMessage: vi.fn(),
}));

vi.mock("@/app/(app)/games/[id]/actions", () => actionMocks);

describe("PixiChattyPanel", () => {
  afterEach(() => {
    cleanup();
    vi.resetAllMocks();
  });

  test("omits the redundant Chatty mini-header", () => {
    render(
      <PixiChattyPanel
        projectId="project-1"
        document={createDefaultGameDocument()}
        onDocumentChange={vi.fn()}
      />,
    );

    expect(screen.queryByRole("heading", { name: "Chatty" })).toBeNull();
    expect(
      screen.queryByText(
        "Describe one change, then check the live game preview.",
      ),
    ).toBeNull();
    expect(
      screen.getByText("Ask Chatty for one change at a time."),
    ).toBeTruthy();
  });

  test("presents example prompts outside the conversation log", () => {
    render(
      <PixiChattyPanel
        projectId="project-1"
        document={createDefaultGameDocument()}
        onDocumentChange={vi.fn()}
      />,
    );

    const conversation = screen.getByRole("log", {
      name: "Chatty conversation",
    });
    const examples = screen.getByRole("region", {
      name: "Example Chatty prompts",
    });

    expect(
      within(conversation).getByText("Ask Chatty for one change at a time."),
    ).toBeTruthy();
    expect(within(conversation).queryAllByRole("button")).toHaveLength(0);
    expect(within(examples).getAllByRole("button")).toHaveLength(4);

    fireEvent.click(
      within(examples).getByRole("button", {
        name: "Make the character move faster",
      }),
    );

    expect(
      (screen.getByLabelText("Message Chatty") as HTMLTextAreaElement).value,
    ).toBe("Make the character move faster");
    expect(
      screen.queryByRole("region", { name: "Example Chatty prompts" }),
    ).toBeNull();
  });

  test("presents arcade example prompts for arcade documents", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    render(
      <PixiChattyPanel
        projectId="project-1"
        document={outcome.document}
        onDocumentChange={vi.fn()}
      />,
    );

    const examples = screen.getByRole("region", {
      name: "Example Chatty prompts",
    });

    expect(within(examples).getAllByRole("button")).toHaveLength(4);
    expect(
      within(examples).getByRole("button", {
        name: "Make the arcade easier",
      }),
    ).toBeTruthy();
    expect(
      within(examples).getByRole("button", {
        name: "Add 5 lives",
      }),
    ).toBeTruthy();
    expect(
      within(examples).getByRole("button", {
        name: "Make Stars be cupcakes",
      }),
    ).toBeTruthy();
    expect(
      within(examples).queryByRole("button", {
        name: "Add a night forest",
      }),
    ).toBeNull();

    fireEvent.click(
      within(examples).getByRole("button", {
        name: "Make Stars be cupcakes",
      }),
    );

    expect(
      (screen.getByLabelText("Message Chatty") as HTMLTextAreaElement).value,
    ).toBe("Make Stars be cupcakes");
  });

  test("uses the current arcade catch object in label prompt examples", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Taco Catcher",
      prompt: "catch tacos and avoid peppers",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }

    render(
      <PixiChattyPanel
        projectId="project-1"
        document={outcome.document}
        onDocumentChange={vi.fn()}
      />,
    );

    const examples = screen.getByRole("region", {
      name: "Example Chatty prompts",
    });

    expect(
      within(examples).getByRole("button", {
        name: "Make Tacos be cupcakes",
      }),
    ).toBeTruthy();
    expect(
      within(examples).getByRole("button", {
        name: "Make Peppers spawn slower",
      }),
    ).toBeTruthy();
    expect(
      within(examples).queryByRole("button", {
        name: "Make Stars be cupcakes",
      }),
    ).toBeNull();
    expect(
      within(examples).queryByRole("button", {
        name: "Make rocks spawn slower",
      }),
    ).toBeNull();
  });

  test("hides catch-object examples when an arcade document has no catch target", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Bubble Stars",
      prompt:
        "make a space ship game where I shoot bubbles at comets and save moons",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected soft-shooter arcade starter prompt creation.");
    }

    render(
      <PixiChattyPanel
        projectId="project-1"
        document={outcome.document}
        onDocumentChange={vi.fn()}
      />,
    );

    const examples = screen.getByRole("region", {
      name: "Example Chatty prompts",
    });

    expect(
      within(examples).queryByRole("button", {
        name: "Make catch objects be cupcakes",
      }),
    ).toBeNull();
    expect(
      within(examples).getByRole("button", {
        name: "Make Comets spawn slower",
      }),
    ).toBeTruthy();
  });

  test("hides spawn-rate examples when an arcade document has no spawner", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Dot Reef",
      prompt: "make a game where a fish swims and eats tiny dots",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected maze-dot arcade starter prompt creation.");
    }

    render(
      <PixiChattyPanel
        projectId="project-1"
        document={outcome.document}
        onDocumentChange={vi.fn()}
      />,
    );

    const examples = screen.getByRole("region", {
      name: "Example Chatty prompts",
    });

    expect(
      within(examples).queryByRole("button", {
        name: "Make Patrol Bubbles spawn slower",
      }),
    ).toBeNull();
    expect(
      within(examples).getByRole("button", {
        name: "Make Tiny Dots be cupcakes",
      }),
    ).toBeTruthy();
  });

  test("passes arcade hazard image requests to preview generation with the hazard role", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Space Gems",
      prompt: "make a rocket dodge astroids and get space gems",
      ageBand: "5-7",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected dodge/collect arcade starter prompt creation.");
    }
    actionMocks.generatePixiChattyImagePreview.mockResolvedValueOnce({
      ok: true,
      reply: "Review this image before I add it.",
      imageUrl: "data:image/png;base64,abc",
      previewToken: "preview-1",
      revisedPrompt: "A friendly asteroid hazard",
    });

    render(
      <PixiChattyPanel
        projectId="project-1"
        document={outcome.document}
        onDocumentChange={vi.fn()}
      />,
    );

    const prompt = "Draw a new asteroid hazard sprite";
    fireEvent.change(screen.getByLabelText("Message Chatty"), {
      target: { value: prompt },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    await screen.findByRole("dialog", { name: "Generated image preview" });
    expect(actionMocks.generatePixiChattyImagePreview).toHaveBeenCalledWith(
      "project-1",
      prompt,
      null,
      "hazard",
    );
  });

  test("routes arcade object transformation prompts to collectible image previews", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Space Gems",
      prompt: "make a rocket dodge astroids and get space gems",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected dodge/collect arcade starter prompt creation.");
    }
    actionMocks.generatePixiChattyImagePreview.mockResolvedValueOnce({
      ok: true,
      reply: "Review this image before I add it.",
      imageUrl: "data:image/png;base64,abc",
      previewToken: "preview-1",
      revisedPrompt: "A cupcake collectible sprite",
    });
    actionMocks.sendPixiChattyMessage.mockResolvedValueOnce({
      ok: true,
      reply: "I renamed the catch objects to Cupcakes.",
      document: outcome.document,
      savedVersion: { versionId: "version-2", version: 2 },
    });

    render(
      <PixiChattyPanel
        projectId="project-1"
        document={outcome.document}
        onDocumentChange={vi.fn()}
      />,
    );

    const prompt = "Make Space Gems be cupcakes";
    fireEvent.change(screen.getByLabelText("Message Chatty"), {
      target: { value: prompt },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    await screen.findByRole("dialog", { name: "Generated image preview" });
    expect(actionMocks.generatePixiChattyImagePreview).toHaveBeenCalledWith(
      "project-1",
      prompt,
      null,
      "collectible",
    );
    expect(actionMocks.sendPixiChattyMessage).not.toHaveBeenCalled();
  });

  test("keeps arcade gameplay tuning prompts on the text Chatty path", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected catch/avoid arcade starter prompt creation.");
    }
    actionMocks.sendPixiChattyMessage.mockResolvedValueOnce({
      ok: true,
      reply: "I changed the arcade spawn rate to 0.8.",
      document: outcome.document,
      savedVersion: { versionId: "version-2", version: 2 },
      responseDisposition: "accepted",
    });
    actionMocks.generatePixiChattyImagePreview.mockResolvedValueOnce({
      ok: true,
      reply: "Review this image before I add it.",
      imageUrl: "data:image/png;base64,abc",
      previewToken: "preview-1",
      revisedPrompt: "A slower rock",
    });

    render(
      <PixiChattyPanel
        projectId="project-1"
        document={outcome.document}
        onDocumentChange={vi.fn()}
      />,
    );

    const prompt = "Make rocks be slower";
    fireEvent.change(screen.getByLabelText("Message Chatty"), {
      target: { value: prompt },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    await waitFor(() => {
      expect(actionMocks.sendPixiChattyMessage).toHaveBeenCalledWith(
        "project-1",
        outcome.document,
        prompt,
        null,
      );
    });
    expect(actionMocks.generatePixiChattyImagePreview).not.toHaveBeenCalled();
  });

  test("applies a distinct hazard type addition through the text Chatty path", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected catch/avoid arcade starter prompt creation.");
    }
    const onDocumentChange = vi.fn();
    actionMocks.sendPixiChattyMessage.mockResolvedValueOnce({
      ok: true,
      reply: "I added Falling Branches as another hazard.",
      document: outcome.document,
      savedVersion: { versionId: "version-2", version: 2 },
      responseDisposition: "accepted",
    } satisfies SendPixiChattyMessageResult);

    render(
      <PixiChattyPanel
        projectId="project-1"
        document={outcome.document}
        onDocumentChange={onDocumentChange}
      />,
    );

    const prompt = "Add falling branches as another hazard.";
    fireEvent.change(screen.getByLabelText("Message Chatty"), {
      target: { value: prompt },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    await screen.findByText("I added Falling Branches as another hazard.");
    expect(actionMocks.sendPixiChattyMessage).toHaveBeenCalledWith(
      "project-1",
      outcome.document,
      prompt,
      null,
    );
    expect(actionMocks.generatePixiChattyImagePreview).not.toHaveBeenCalled();
    expect(onDocumentChange).toHaveBeenCalledWith(outcome.document, {
      versionId: "version-2",
      version: 2,
    });
  });

  test("applies simultaneous-density replies through the text Chatty path", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected catch/avoid arcade starter prompt creation.");
    }
    const onDocumentChange = vi.fn();
    actionMocks.sendPixiChattyMessage.mockResolvedValueOnce({
      ok: true,
      reply: "I made one more hazard appear at the same time.",
      document: outcome.document,
      savedVersion: { versionId: "version-2", version: 2 },
      responseDisposition: "accepted",
    });

    render(
      <PixiChattyPanel
        projectId="project-1"
        document={outcome.document}
        onDocumentChange={onDocumentChange}
      />,
    );

    const prompt = "Add more hazards";
    fireEvent.change(screen.getByLabelText("Message Chatty"), {
      target: { value: prompt },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    await screen.findByText("I made one more hazard appear at the same time.");
    expect(actionMocks.sendPixiChattyMessage).toHaveBeenCalledWith(
      "project-1",
      outcome.document,
      prompt,
      null,
    );
    expect(actionMocks.generatePixiChattyImagePreview).not.toHaveBeenCalled();
    expect(onDocumentChange).toHaveBeenCalledWith(
      outcome.document,
      expect.objectContaining({ versionId: "version-2" }),
    );
  });

  test("applies spawn-frequency replies through the text Chatty path", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected catch/avoid arcade starter prompt creation.");
    }
    const onDocumentChange = vi.fn();
    actionMocks.sendPixiChattyMessage.mockResolvedValueOnce({
      ok: true,
      reply: "I made hazards spawn more often.",
      document: outcome.document,
      savedVersion: { versionId: "version-2", version: 2 },
      responseDisposition: "accepted",
    });

    render(
      <PixiChattyPanel
        projectId="project-1"
        document={outcome.document}
        onDocumentChange={onDocumentChange}
      />,
    );

    const prompt = "Spawn hazards more often";
    fireEvent.change(screen.getByLabelText("Message Chatty"), {
      target: { value: prompt },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    await screen.findByText("I made hazards spawn more often.");
    expect(actionMocks.sendPixiChattyMessage).toHaveBeenCalledWith(
      "project-1",
      outcome.document,
      prompt,
      null,
    );
    expect(actionMocks.generatePixiChattyImagePreview).not.toHaveBeenCalled();
    expect(onDocumentChange).toHaveBeenCalledWith(
      outcome.document,
      expect.objectContaining({ versionId: "version-2" }),
    );
  });

  test("applies named hazard-speed replies through the text Chatty path", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected catch/avoid arcade starter prompt creation.");
    }
    const onDocumentChange = vi.fn();
    actionMocks.sendPixiChattyMessage.mockResolvedValueOnce({
      ok: true,
      reply: "I made Rocks move slower.",
      document: outcome.document,
      savedVersion: { versionId: "version-2", version: 2 },
      responseDisposition: "accepted",
    });

    render(
      <PixiChattyPanel
        projectId="project-1"
        document={outcome.document}
        onDocumentChange={onDocumentChange}
      />,
    );

    const prompt = "Make the rocks slower";
    fireEvent.change(screen.getByLabelText("Message Chatty"), {
      target: { value: prompt },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    await screen.findByText("I made Rocks move slower.");
    expect(actionMocks.sendPixiChattyMessage).toHaveBeenCalledWith(
      "project-1",
      outcome.document,
      prompt,
      null,
    );
    expect(actionMocks.generatePixiChattyImagePreview).not.toHaveBeenCalled();
    expect(onDocumentChange).toHaveBeenCalledWith(
      outcome.document,
      expect.objectContaining({ versionId: "version-2" }),
    );
  });

  test("applies named hazard-motion replies through the text Chatty path", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected catch/avoid arcade starter prompt creation.");
    }
    const onDocumentChange = vi.fn();
    actionMocks.sendPixiChattyMessage.mockResolvedValueOnce({
      ok: true,
      reply: "I made Rocks move in a gentle weave.",
      document: outcome.document,
      savedVersion: { versionId: "version-2", version: 2 },
      responseDisposition: "accepted",
    });

    render(
      <PixiChattyPanel
        projectId="project-1"
        document={outcome.document}
        onDocumentChange={onDocumentChange}
      />,
    );

    const prompt = "Make the rocks zigzag";
    fireEvent.change(screen.getByLabelText("Message Chatty"), {
      target: { value: prompt },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    await screen.findByText("I made Rocks move in a gentle weave.");
    expect(actionMocks.sendPixiChattyMessage).toHaveBeenCalledWith(
      "project-1",
      outcome.document,
      prompt,
      null,
    );
    expect(actionMocks.generatePixiChattyImagePreview).not.toHaveBeenCalled();
    expect(onDocumentChange).toHaveBeenCalledWith(
      outcome.document,
      expect.objectContaining({ versionId: "version-2" }),
    );
  });

  test("applies named hazard-abundance replies through the text Chatty path", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected catch/avoid arcade starter prompt creation.");
    }
    const onDocumentChange = vi.fn();
    actionMocks.sendPixiChattyMessage.mockResolvedValueOnce({
      ok: true,
      reply: "I added more Rocks.",
      document: outcome.document,
      savedVersion: { versionId: "version-2", version: 2 },
      responseDisposition: "accepted",
    });

    render(
      <PixiChattyPanel
        projectId="project-1"
        document={outcome.document}
        onDocumentChange={onDocumentChange}
      />,
    );

    const prompt = "Add more rocks";
    fireEvent.change(screen.getByLabelText("Message Chatty"), {
      target: { value: prompt },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    await screen.findByText("I added more Rocks.");
    expect(actionMocks.sendPixiChattyMessage).toHaveBeenCalledWith(
      "project-1",
      outcome.document,
      prompt,
      null,
    );
    expect(actionMocks.generatePixiChattyImagePreview).not.toHaveBeenCalled();
    expect(onDocumentChange).toHaveBeenCalledWith(
      outcome.document,
      expect.objectContaining({ versionId: "version-2" }),
    );
  });

  test("keeps arcade fast and slow adjective prompts on the text Chatty path", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected catch/avoid arcade starter prompt creation.");
    }
    actionMocks.sendPixiChattyMessage.mockResolvedValueOnce({
      ok: true,
      reply: "I changed the arcade spawn rate to 0.8.",
      document: outcome.document,
      savedVersion: { versionId: "version-2", version: 2 },
      responseDisposition: "accepted",
    });
    actionMocks.generatePixiChattyImagePreview.mockResolvedValueOnce({
      ok: true,
      reply: "Review this image before I add it.",
      imageUrl: "data:image/png;base64,abc",
      previewToken: "preview-1",
      revisedPrompt: "A slow rock",
    });

    render(
      <PixiChattyPanel
        projectId="project-1"
        document={outcome.document}
        onDocumentChange={vi.fn()}
      />,
    );

    const prompt = "Make rocks be slow";
    fireEvent.change(screen.getByLabelText("Message Chatty"), {
      target: { value: prompt },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    await waitFor(() => {
      expect(actionMocks.sendPixiChattyMessage).toHaveBeenCalledWith(
        "project-1",
        outcome.document,
        prompt,
        null,
      );
    });
    expect(actionMocks.generatePixiChattyImagePreview).not.toHaveBeenCalled();
  });

  test("keeps arcade speed prompts with degree words on the text Chatty path", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected catch/avoid arcade starter prompt creation.");
    }
    actionMocks.sendPixiChattyMessage.mockResolvedValueOnce({
      ok: true,
      reply: "I changed the arcade spawn rate to 0.8.",
      document: outcome.document,
      savedVersion: { versionId: "version-2", version: 2 },
      responseDisposition: "accepted",
    });
    actionMocks.generatePixiChattyImagePreview.mockResolvedValueOnce({
      ok: true,
      reply: "Review this image before I add it.",
      imageUrl: "data:image/png;base64,abc",
      previewToken: "preview-1",
      revisedPrompt: "A very slow rock",
    });

    render(
      <PixiChattyPanel
        projectId="project-1"
        document={outcome.document}
        onDocumentChange={vi.fn()}
      />,
    );

    const prompt = "Make rocks be very slow";
    fireEvent.change(screen.getByLabelText("Message Chatty"), {
      target: { value: prompt },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    await waitFor(() => {
      expect(actionMocks.sendPixiChattyMessage).toHaveBeenCalledWith(
        "project-1",
        outcome.document,
        prompt,
        null,
      );
    });
    expect(actionMocks.generatePixiChattyImagePreview).not.toHaveBeenCalled();
  });

  test("keeps arcade score prompts with numbers on the text Chatty path", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected catch/avoid arcade starter prompt creation.");
    }
    actionMocks.sendPixiChattyMessage.mockResolvedValueOnce({
      ok: true,
      reply:
        "I can rename arcade objects, but I can't change point values yet.",
      document: outcome.document,
      savedVersion: { versionId: "version-2", version: 2 },
      responseDisposition: "rejected",
    });
    actionMocks.generatePixiChattyImagePreview.mockResolvedValueOnce({
      ok: true,
      reply: "Review this image before I add it.",
      imageUrl: "data:image/png;base64,abc",
      previewToken: "preview-1",
      revisedPrompt: "A worth 10 points star",
    });

    render(
      <PixiChattyPanel
        projectId="project-1"
        document={outcome.document}
        onDocumentChange={vi.fn()}
      />,
    );

    const prompt = "Make stars be worth 10 points each";
    fireEvent.change(screen.getByLabelText("Message Chatty"), {
      target: { value: prompt },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    await waitFor(() => {
      expect(actionMocks.sendPixiChattyMessage).toHaveBeenCalledWith(
        "project-1",
        outcome.document,
        prompt,
        null,
      );
    });
    expect(actionMocks.generatePixiChattyImagePreview).not.toHaveBeenCalled();
  });

  test("keeps arcade score prompts with natural context on the text Chatty path", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected catch/avoid arcade starter prompt creation.");
    }
    for (const prompt of [
      "Make stars be 10 points in the game",
      "Make stars be 10 points when caught",
      "Make stars be 10 points on hit",
    ]) {
      actionMocks.sendPixiChattyMessage.mockResolvedValueOnce({
        ok: true,
        reply:
          "I can rename arcade objects, but I can't change point values yet.",
        document: outcome.document,
        savedVersion: { versionId: "version-2", version: 2 },
        responseDisposition: "rejected",
      });
      actionMocks.generatePixiChattyImagePreview.mockResolvedValueOnce({
        ok: true,
        reply: "Review this image before I add it.",
        imageUrl: "data:image/png;base64,abc",
        previewToken: "preview-1",
        revisedPrompt: "A score-tuned star",
      });

      render(
        <PixiChattyPanel
          projectId="project-1"
          document={outcome.document}
          onDocumentChange={vi.fn()}
        />,
      );

      fireEvent.change(screen.getByLabelText("Message Chatty"), {
        target: { value: prompt },
      });
      fireEvent.click(screen.getByRole("button", { name: "Send" }));

      await waitFor(() => {
        expect(actionMocks.sendPixiChattyMessage).toHaveBeenCalledWith(
          "project-1",
          outcome.document,
          prompt,
          null,
        );
      });
      expect(actionMocks.generatePixiChattyImagePreview).not.toHaveBeenCalled();

      cleanup();
      vi.clearAllMocks();
    }
  });

  test("keeps arcade plural score prompts on the text Chatty path", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected catch/avoid arcade starter prompt creation.");
    }
    actionMocks.sendPixiChattyMessage.mockResolvedValueOnce({
      ok: true,
      reply:
        "I can rename arcade objects, but I can't change point values yet.",
      document: outcome.document,
      savedVersion: { versionId: "version-2", version: 2 },
      responseDisposition: "rejected",
    });
    actionMocks.generatePixiChattyImagePreview.mockResolvedValueOnce({
      ok: true,
      reply: "Review this image before I add it.",
      imageUrl: "data:image/png;base64,abc",
      previewToken: "preview-1",
      revisedPrompt: "A worth more scores star",
    });

    render(
      <PixiChattyPanel
        projectId="project-1"
        document={outcome.document}
        onDocumentChange={vi.fn()}
      />,
    );

    const prompt = "Make stars be worth more scores";
    fireEvent.change(screen.getByLabelText("Message Chatty"), {
      target: { value: prompt },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    await waitFor(() => {
      expect(actionMocks.sendPixiChattyMessage).toHaveBeenCalledWith(
        "project-1",
        outcome.document,
        prompt,
        null,
      );
    });
    expect(actionMocks.generatePixiChattyImagePreview).not.toHaveBeenCalled();
  });

  test("keeps arcade score quantity prompts on the text Chatty path", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected catch/avoid arcade starter prompt creation.");
    }
    actionMocks.sendPixiChattyMessage.mockResolvedValueOnce({
      ok: true,
      reply:
        "I can rename arcade objects, but I can't change point values yet.",
      document: outcome.document,
      savedVersion: { versionId: "version-2", version: 2 },
      responseDisposition: "rejected",
    });
    actionMocks.generatePixiChattyImagePreview.mockResolvedValueOnce({
      ok: true,
      reply: "Review this image before I add it.",
      imageUrl: "data:image/png;base64,abc",
      previewToken: "preview-1",
      revisedPrompt: "A worth a lot of points star",
    });

    render(
      <PixiChattyPanel
        projectId="project-1"
        document={outcome.document}
        onDocumentChange={vi.fn()}
      />,
    );

    const prompt = "Make stars be worth a lot of points";
    fireEvent.change(screen.getByLabelText("Message Chatty"), {
      target: { value: prompt },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    await waitFor(() => {
      expect(actionMocks.sendPixiChattyMessage).toHaveBeenCalledWith(
        "project-1",
        outcome.document,
        prompt,
        null,
      );
    });
    expect(actionMocks.generatePixiChattyImagePreview).not.toHaveBeenCalled();
  });

  test("keeps arcade score superlative prompts on the text Chatty path", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected catch/avoid arcade starter prompt creation.");
    }

    for (const prompt of [
      "Make stars be worth the most points",
      "Make stars be worth 5 points per catch",
      "Make stars be worth double points",
      "Make stars be worth twice as many points",
    ]) {
      actionMocks.sendPixiChattyMessage.mockResolvedValueOnce({
        ok: true,
        reply:
          "I can rename arcade objects, but I can't change point values yet.",
        document: outcome.document,
        savedVersion: { versionId: "version-2", version: 2 },
        responseDisposition: "rejected",
      });
      actionMocks.generatePixiChattyImagePreview.mockResolvedValueOnce({
        ok: true,
        reply: "Review this image before I add it.",
        imageUrl: "data:image/png;base64,abc",
        previewToken: "preview-1",
        revisedPrompt: "A score-tuned star",
      });

      render(
        <PixiChattyPanel
          projectId="project-1"
          document={outcome.document}
          onDocumentChange={vi.fn()}
        />,
      );

      fireEvent.change(screen.getByLabelText("Message Chatty"), {
        target: { value: prompt },
      });
      fireEvent.click(screen.getByRole("button", { name: "Send" }));

      await waitFor(() => {
        expect(actionMocks.sendPixiChattyMessage).toHaveBeenCalledWith(
          "project-1",
          outcome.document,
          prompt,
          null,
        );
      });
      expect(actionMocks.generatePixiChattyImagePreview).not.toHaveBeenCalled();

      cleanup();
      vi.clearAllMocks();
    }
  });

  test("keeps arcade difficulty phrases on the text Chatty path", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected catch/avoid arcade starter prompt creation.");
    }
    actionMocks.sendPixiChattyMessage.mockResolvedValueOnce({
      ok: true,
      reply: "I changed the arcade difficulty to easy.",
      document: outcome.document,
      savedVersion: { versionId: "version-2", version: 2 },
      responseDisposition: "accepted",
    });
    actionMocks.generatePixiChattyImagePreview.mockResolvedValueOnce({
      ok: true,
      reply: "Review this image before I add it.",
      imageUrl: "data:image/png;base64,abc",
      previewToken: "preview-1",
      revisedPrompt: "An easier to dodge rock",
    });

    render(
      <PixiChattyPanel
        projectId="project-1"
        document={outcome.document}
        onDocumentChange={vi.fn()}
      />,
    );

    const prompt = "Make rocks be easier to dodge please";
    fireEvent.change(screen.getByLabelText("Message Chatty"), {
      target: { value: prompt },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    await waitFor(() => {
      expect(actionMocks.sendPixiChattyMessage).toHaveBeenCalledWith(
        "project-1",
        outcome.document,
        prompt,
        null,
      );
    });
    expect(actionMocks.generatePixiChattyImagePreview).not.toHaveBeenCalled();
  });

  test("uses the transformed arcade source object to choose the image role", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Space Gems",
      prompt: "make a rocket dodge astroids and get space gems",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected dodge/collect arcade starter prompt creation.");
    }
    actionMocks.generatePixiChattyImagePreview.mockResolvedValueOnce({
      ok: true,
      reply: "Review this image before I add it.",
      imageUrl: "data:image/png;base64,abc",
      previewToken: "preview-1",
      revisedPrompt: "A cupcake rocket player sprite",
    });

    render(
      <PixiChattyPanel
        projectId="project-1"
        document={outcome.document}
        onDocumentChange={vi.fn()}
      />,
    );

    const prompt = "Make the rocket be a cupcake";
    fireEvent.change(screen.getByLabelText("Message Chatty"), {
      target: { value: prompt },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    await screen.findByRole("dialog", { name: "Generated image preview" });
    expect(actionMocks.generatePixiChattyImagePreview).toHaveBeenCalledWith(
      "project-1",
      prompt,
      null,
      "arcade-player-object",
    );
  });

  test("keeps arcade visual replacements with fast or slow object descriptions on image previews", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Space Gems",
      prompt: "make a rocket dodge astroids and get space gems",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected dodge/collect arcade starter prompt creation.");
    }
    actionMocks.generatePixiChattyImagePreview.mockResolvedValueOnce({
      ok: true,
      reply: "Review this image before I add it.",
      imageUrl: "data:image/png;base64,abc",
      previewToken: "preview-1",
      revisedPrompt: "A fast race car player sprite",
    });
    actionMocks.sendPixiChattyMessage.mockResolvedValueOnce({
      ok: true,
      reply: "I changed the player.",
      document: outcome.document,
      savedVersion: { versionId: "version-2", version: 2 },
      responseDisposition: "accepted",
    });

    render(
      <PixiChattyPanel
        projectId="project-1"
        document={outcome.document}
        onDocumentChange={vi.fn()}
      />,
    );

    const prompt = "Make the rocket be a fast race car";
    fireEvent.change(screen.getByLabelText("Message Chatty"), {
      target: { value: prompt },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    await screen.findByRole("dialog", { name: "Generated image preview" });
    expect(actionMocks.generatePixiChattyImagePreview).toHaveBeenCalledWith(
      "project-1",
      prompt,
      null,
      "arcade-player-object",
    );
  });

  test("keeps score-adjacent visual descriptions on image previews", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected catch/avoid arcade starter prompt creation.");
    }
    actionMocks.generatePixiChattyImagePreview.mockResolvedValueOnce({
      ok: true,
      reply: "Review this image before I add it.",
      imageUrl: "data:image/png;base64,abc",
      previewToken: "preview-1",
      revisedPrompt: "Many glowing points of light collectible",
    });
    actionMocks.sendPixiChattyMessage.mockResolvedValueOnce({
      ok: true,
      reply: "I renamed the catch objects.",
      document: outcome.document,
      savedVersion: { versionId: "version-2", version: 2 },
      responseDisposition: "accepted",
    });

    render(
      <PixiChattyPanel
        projectId="project-1"
        document={outcome.document}
        onDocumentChange={vi.fn()}
      />,
    );

    const prompt = "Make stars be many points of light";
    fireEvent.change(screen.getByLabelText("Message Chatty"), {
      target: { value: prompt },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    await screen.findByRole("dialog", { name: "Generated image preview" });
    expect(actionMocks.generatePixiChattyImagePreview).toHaveBeenCalledWith(
      "project-1",
      prompt,
      null,
      "collectible",
    );
    expect(actionMocks.sendPixiChattyMessage).not.toHaveBeenCalled();
  });

  test("keeps score-word visual descriptions on image previews", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected catch/avoid arcade starter prompt creation.");
    }
    actionMocks.generatePixiChattyImagePreview.mockResolvedValueOnce({
      ok: true,
      reply: "Review this image before I add it.",
      imageUrl: "data:image/png;base64,abc",
      previewToken: "preview-1",
      revisedPrompt: "A musical score for piano collectible",
    });
    actionMocks.sendPixiChattyMessage.mockResolvedValueOnce({
      ok: true,
      reply: "I renamed the catch objects.",
      document: outcome.document,
      savedVersion: { versionId: "version-2", version: 2 },
      responseDisposition: "accepted",
    });

    render(
      <PixiChattyPanel
        projectId="project-1"
        document={outcome.document}
        onDocumentChange={vi.fn()}
      />,
    );

    const prompt = "Make stars be musical scores for piano";
    fireEvent.change(screen.getByLabelText("Message Chatty"), {
      target: { value: prompt },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    await screen.findByRole("dialog", { name: "Generated image preview" });
    expect(actionMocks.generatePixiChattyImagePreview).toHaveBeenCalledWith(
      "project-1",
      prompt,
      null,
      "collectible",
    );
    expect(actionMocks.sendPixiChattyMessage).not.toHaveBeenCalled();
  });

  test("keeps numeric point-shape visual descriptions on image previews", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected catch/avoid arcade starter prompt creation.");
    }
    for (const prompt of [
      "Make stars be 5 points star",
      "Make stars be 5 points on the star",
    ]) {
      actionMocks.generatePixiChattyImagePreview.mockResolvedValueOnce({
        ok: true,
        reply: "Review this image before I add it.",
        imageUrl: "data:image/png;base64,abc",
        previewToken: "preview-1",
        revisedPrompt: "A five-point star collectible",
      });
      actionMocks.sendPixiChattyMessage.mockResolvedValueOnce({
        ok: true,
        reply: "I renamed the catch objects.",
        document: outcome.document,
        savedVersion: { versionId: "version-2", version: 2 },
        responseDisposition: "accepted",
      });

      render(
        <PixiChattyPanel
          projectId="project-1"
          document={outcome.document}
          onDocumentChange={vi.fn()}
        />,
      );

      fireEvent.change(screen.getByLabelText("Message Chatty"), {
        target: { value: prompt },
      });
      fireEvent.click(screen.getByRole("button", { name: "Send" }));

      await screen.findByRole("dialog", { name: "Generated image preview" });
      expect(actionMocks.generatePixiChattyImagePreview).toHaveBeenCalledWith(
        "project-1",
        prompt,
        null,
        "collectible",
      );
      expect(actionMocks.sendPixiChattyMessage).not.toHaveBeenCalled();

      cleanup();
      vi.clearAllMocks();
    }
  });

  test("matches transformed arcade source names before replacement keywords", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Taco Basket",
      prompt:
        "Make a game where I catch falling tacos in a basket but avoid spicy peppers.",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected catch/avoid arcade starter prompt creation.");
    }
    actionMocks.generatePixiChattyImagePreview.mockResolvedValueOnce({
      ok: true,
      reply: "Review this image before I add it.",
      imageUrl: "data:image/png;base64,abc",
      previewToken: "preview-1",
      revisedPrompt: "A cupcake pepper hazard sprite",
    });

    render(
      <PixiChattyPanel
        projectId="project-1"
        document={outcome.document}
        onDocumentChange={vi.fn()}
      />,
    );

    const prompt = "Make Peppers be cupcakes";
    fireEvent.change(screen.getByLabelText("Message Chatty"), {
      target: { value: prompt },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    await screen.findByRole("dialog", { name: "Generated image preview" });
    expect(actionMocks.generatePixiChattyImagePreview).toHaveBeenCalledWith(
      "project-1",
      prompt,
      null,
      "hazard",
    );
  });

  test("routes arcade background-only prompts to preview generation with the background role", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Dot Reef",
      prompt: "make a game where a fish swims and eats tiny dots",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected maze-dot arcade starter prompt creation.");
    }
    actionMocks.generatePixiChattyImagePreview.mockResolvedValueOnce({
      ok: true,
      reply: "Review this image before I add it.",
      imageUrl: "data:image/png;base64,abc",
      previewToken: "preview-1",
      revisedPrompt: "A friendly reef sky background",
    });
    actionMocks.sendPixiChattyMessage.mockResolvedValueOnce({
      ok: true,
      reply: "I changed the background.",
      document: outcome.document,
      savedVersion: { versionId: "version-2", version: 2 },
    });

    render(
      <PixiChattyPanel
        projectId="project-1"
        document={outcome.document}
        onDocumentChange={vi.fn()}
      />,
    );

    const prompt = "Add a sky background";
    fireEvent.change(screen.getByLabelText("Message Chatty"), {
      target: { value: prompt },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    await screen.findByRole("dialog", { name: "Generated image preview" });
    expect(actionMocks.generatePixiChattyImagePreview).toHaveBeenCalledWith(
      "project-1",
      prompt,
      null,
      "background",
    );
    expect(actionMocks.sendPixiChattyMessage).not.toHaveBeenCalled();
  });

  test("routes arcade background transformation prompts to preview generation", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Dot Reef",
      prompt: "make a game where a fish swims and eats tiny dots",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected maze-dot arcade starter prompt creation.");
    }
    actionMocks.generatePixiChattyImagePreview.mockResolvedValueOnce({
      ok: true,
      reply: "Review this image before I add it.",
      imageUrl: "data:image/png;base64,abc",
      previewToken: "preview-1",
      revisedPrompt: "A space arcade background",
    });
    actionMocks.sendPixiChattyMessage.mockResolvedValueOnce({
      ok: true,
      reply: "I changed the background.",
      document: outcome.document,
      savedVersion: { versionId: "version-2", version: 2 },
    });

    render(
      <PixiChattyPanel
        projectId="project-1"
        document={outcome.document}
        onDocumentChange={vi.fn()}
      />,
    );

    const prompt = "Change the background to space";
    fireEvent.change(screen.getByLabelText("Message Chatty"), {
      target: { value: prompt },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    await screen.findByRole("dialog", { name: "Generated image preview" });
    expect(actionMocks.generatePixiChattyImagePreview).toHaveBeenCalledWith(
      "project-1",
      prompt,
      null,
      "background",
    );
    expect(actionMocks.sendPixiChattyMessage).not.toHaveBeenCalled();
  });

  test("keeps explicit arcade background image prompts on the background role", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Space Gems",
      prompt: "make a rocket dodge astroids and get space gems",
      ageBand: "5-7",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected dodge/collect arcade starter prompt creation.");
    }
    actionMocks.generatePixiChattyImagePreview.mockResolvedValueOnce({
      ok: true,
      reply: "Review this image before I add it.",
      imageUrl: "data:image/png;base64,abc",
      previewToken: "preview-1",
      revisedPrompt: "A space background with asteroids and coins",
    });

    render(
      <PixiChattyPanel
        projectId="project-1"
        document={outcome.document}
        onDocumentChange={vi.fn()}
      />,
    );

    const prompt =
      "Draw a background behind the rocket player with asteroids and coins";
    fireEvent.change(screen.getByLabelText("Message Chatty"), {
      target: { value: prompt },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    await screen.findByRole("dialog", { name: "Generated image preview" });
    expect(actionMocks.generatePixiChattyImagePreview).toHaveBeenCalledWith(
      "project-1",
      prompt,
      null,
      "background",
    );
  });

  test("keeps arcade sprite prompts with background qualifiers on object roles", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Space Gems",
      prompt: "make a rocket dodge astroids and get space gems",
      ageBand: "5-7",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected dodge/collect arcade starter prompt creation.");
    }

    const cases = [
      {
        prompt: "Draw a rocket player sprite on a transparent background",
        assetKind: "arcade-player-object",
      },
      {
        prompt: "Draw a rocket player on a transparent background",
        assetKind: "arcade-player-object",
      },
      {
        prompt: "Draw a rocket player on a transparent backdrop",
        assetKind: "arcade-player-object",
      },
      {
        prompt: "Draw an asteroid hazard sprite with no background",
        assetKind: "hazard",
      },
      {
        prompt: "Draw an asteroid hazard with no background",
        assetKind: "hazard",
      },
      {
        prompt: "Draw a crystal collectible sprite on a plain background",
        assetKind: "collectible",
      },
      {
        prompt: "Draw a mushroom prop with no background",
        assetKind: "pixi-prop",
      },
      {
        prompt: "Draw a mushroom prop, no background",
        assetKind: "pixi-prop",
      },
      {
        prompt: "Draw a bridge asset on a transparent backdrop",
        assetKind: "pixi-prop",
      },
      {
        prompt: "Draw a rocket player sprite, transparent background",
        assetKind: "arcade-player-object",
      },
      {
        prompt: "Draw a mushroom with no background",
        assetKind: "pixi-prop",
      },
      {
        prompt: "Draw a bridge on a transparent backdrop",
        assetKind: "pixi-prop",
      },
      {
        prompt: "Draw a mushroom on a plain background",
        assetKind: "pixi-prop",
      },
      {
        prompt: "Draw a mushroom, no background",
        assetKind: "pixi-prop",
      },
      {
        prompt: "Draw a bridge, transparent backdrop",
        assetKind: "pixi-prop",
      },
      {
        prompt: "Generate a mushroom, transparent background",
        assetKind: "pixi-prop",
      },
      {
        prompt: "Make a bridge with no background",
        assetKind: "pixi-prop",
      },
    ] as const;

    for (const { prompt, assetKind } of cases) {
      actionMocks.generatePixiChattyImagePreview.mockResolvedValueOnce({
        ok: true,
        reply: "Review this image before I add it.",
        imageUrl: "data:image/png;base64,abc",
        previewToken: "preview-1",
        revisedPrompt: prompt,
      });

      render(
        <PixiChattyPanel
          projectId="project-1"
          document={outcome.document}
          onDocumentChange={vi.fn()}
        />,
      );

      fireEvent.change(screen.getByLabelText("Message Chatty"), {
        target: { value: prompt },
      });
      fireEvent.click(screen.getByRole("button", { name: "Send" }));

      await screen.findByRole("dialog", { name: "Generated image preview" });
      expect(actionMocks.generatePixiChattyImagePreview).toHaveBeenCalledWith(
        "project-1",
        prompt,
        null,
        assetKind,
      );

      cleanup();
      vi.clearAllMocks();
    }
  });

  test("keeps sky-colored player image prompts on the arcade player role", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Space Gems",
      prompt: "make a rocket dodge astroids and get space gems",
      ageBand: "5-7",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected dodge/collect arcade starter prompt creation.");
    }
    actionMocks.generatePixiChattyImagePreview.mockResolvedValueOnce({
      ok: true,
      reply: "Review this image before I add it.",
      imageUrl: "data:image/png;base64,abc",
      previewToken: "preview-1",
      revisedPrompt: "A sky blue rocket player",
    });

    render(
      <PixiChattyPanel
        projectId="project-1"
        document={outcome.document}
        expectedVersionId={null}
        onDocumentChange={vi.fn()}
      />,
    );

    const prompt = "Draw a sky blue rocket player sprite";
    fireEvent.change(screen.getByLabelText("Message Chatty"), {
      target: { value: prompt },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    await screen.findByRole("dialog", { name: "Generated image preview" });
    expect(actionMocks.generatePixiChattyImagePreview).toHaveBeenCalledWith(
      "project-1",
      prompt,
      null,
      "arcade-player-object",
      null,
    );
  });

  test("routes key-door guide generation prompts to Chatty operations", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Key Grove",
      prompt: "make a key door puzzle where a kid finds a key and opens a gate",
      ageBand: "8-10",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected key-door story prompt creation.");
    }
    actionMocks.sendPixiChattyMessage.mockResolvedValueOnce({
      ok: true,
      reply: "I added a short guide hint.",
      document: outcome.document,
      responseDisposition: "accepted",
      savedVersion: { versionId: "version-2", version: 2 },
    });

    render(
      <PixiChattyPanel
        projectId="project-1"
        document={outcome.document}
        expectedVersionId={null}
        onDocumentChange={vi.fn()}
      />,
    );

    const prompt = "Generate a guide hint for the key door";
    fireEvent.change(screen.getByLabelText("Message Chatty"), {
      target: { value: prompt },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    await waitFor(() => {
      expect(actionMocks.sendPixiChattyMessage).toHaveBeenCalledWith(
        "project-1",
        outcome.document,
        prompt,
        null,
        null,
      );
    });
    expect(actionMocks.generatePixiChattyImagePreview).not.toHaveBeenCalled();
  });

  test("keeps the arcade image role when retrying a preview", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Space Gems",
      prompt: "make a rocket dodge astroids and get space gems",
      ageBand: "5-7",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected dodge/collect arcade starter prompt creation.");
    }
    actionMocks.generatePixiChattyImagePreview
      .mockResolvedValueOnce({
        ok: true,
        reply: "Review this image before I add it.",
        imageUrl: "data:image/png;base64,abc",
        previewToken: "preview-1",
        revisedPrompt: "A friendly gem",
      })
      .mockResolvedValueOnce({
        ok: true,
        reply: "Review this image before I add it.",
        imageUrl: "data:image/png;base64,def",
        previewToken: "preview-2",
        revisedPrompt: "A second friendly gem",
      });
    actionMocks.rejectPixiChattyImagePreview.mockResolvedValue({
      ok: true,
    });

    render(
      <PixiChattyPanel
        projectId="project-1"
        document={outcome.document}
        onDocumentChange={vi.fn()}
      />,
    );

    const prompt = "Draw a crystal collectible sprite";
    fireEvent.change(screen.getByLabelText("Message Chatty"), {
      target: { value: prompt },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    const dialog = await screen.findByRole("dialog", {
      name: "Generated image preview",
    });
    fireEvent.click(
      await within(dialog).findByRole("button", { name: "Try again" }),
    );

    await waitFor(() => {
      expect(actionMocks.generatePixiChattyImagePreview).toHaveBeenCalledTimes(
        2,
      );
    });
    expect(actionMocks.generatePixiChattyImagePreview).toHaveBeenNthCalledWith(
      1,
      "project-1",
      prompt,
      null,
      "collectible",
    );
    expect(actionMocks.generatePixiChattyImagePreview).toHaveBeenNthCalledWith(
      2,
      "project-1",
      prompt,
      null,
      "collectible",
    );
  });

  test("labels transcript messages for assistive tech and wraps long text", async () => {
    const longPrompt = `Make-${"speed".repeat(32)}`;
    const longReply = `Done-${"reply".repeat(32)}`;
    actionMocks.sendPixiChattyMessage.mockResolvedValueOnce({
      ok: true,
      reply: longReply,
      document: createDefaultGameDocument(),
      responseDisposition: "accepted",
      savedVersion: { versionId: "version-2", version: 2 },
    });

    render(
      <PixiChattyPanel
        projectId="project-1"
        document={createDefaultGameDocument()}
        onDocumentChange={vi.fn()}
      />,
    );

    fireEvent.change(screen.getByLabelText("Message Chatty"), {
      target: { value: longPrompt },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    const conversation = screen.getByRole("log", {
      name: "Chatty conversation",
    });
    const userBubble = await within(conversation).findByText(
      (_, element) =>
        element?.tagName.toLowerCase() === "p" &&
        element.textContent === longPrompt,
    );
    const chattyBubble = await within(conversation).findByText(
      (_, element) =>
        element?.tagName.toLowerCase() === "p" &&
        element.textContent === longReply,
    );

    expect(within(conversation).getByText("You:")).toBeTruthy();
    expect(within(conversation).getByText("Chatty:")).toBeTruthy();
    expect(userBubble.className).toContain("[overflow-wrap:anywhere]");
    expect(chattyBubble.className).toContain("[overflow-wrap:anywhere]");
  });

  test("moves focus into the image preview dialog and traps tab focus", async () => {
    actionMocks.generatePixiChattyImagePreview
      .mockResolvedValueOnce({
        ok: true,
        reply: "Review this image before I add it.",
        imageUrl: "data:image/png;base64,abc",
        previewToken: "preview-1",
        revisedPrompt: `A friendly ${"tree".repeat(24)}`,
      })
      .mockResolvedValueOnce({
        ok: true,
        reply: "Review this image before I add it.",
        imageUrl: "data:image/png;base64,def",
        previewToken: "preview-2",
        revisedPrompt: "A second friendly tree",
      });
    actionMocks.rejectPixiChattyImagePreview.mockResolvedValue({
      ok: true,
    });

    const { container } = render(
      <PixiChattyPanel
        projectId="project-1"
        document={createDefaultGameDocument()}
        onDocumentChange={vi.fn()}
      />,
    );

    const messageField = screen.getByLabelText("Message Chatty");
    messageField.focus();
    fireEvent.change(messageField, {
      target: { value: "Draw a friendly tree prop" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    const dialog = await screen.findByRole("dialog", {
      name: "Generated image preview",
    });
    const useThisButton = await within(dialog).findByRole("button", {
      name: "Use this",
    });
    const tryAgainButton = await within(dialog).findByRole("button", {
      name: "Try again",
    });
    const panelContent = screen.getByTestId("pixi-chatty-panel-content");

    await waitFor(() => {
      expect(globalThis.document.activeElement).toBe(useThisButton);
    });
    expect(container.getAttribute("aria-hidden")).toBe("true");
    expect((container as HTMLDivElement & { inert?: boolean }).inert).toBe(
      true,
    );

    fireEvent.keyDown(dialog, { key: "Tab" });
    expect(globalThis.document.activeElement).toBe(tryAgainButton);

    fireEvent.keyDown(dialog, { key: "Tab", shiftKey: true });
    expect(globalThis.document.activeElement).toBe(useThisButton);

    fireEvent.click(tryAgainButton);
    await waitFor(() => {
      expect(actionMocks.generatePixiChattyImagePreview).toHaveBeenCalledTimes(
        2,
      );
    });

    const retriedDialog = await screen.findByRole("dialog", {
      name: "Generated image preview",
    });
    await within(retriedDialog).findByText("A second friendly tree");
    const retriedUseThisButton = await within(retriedDialog).findByRole(
      "button",
      { name: "Use this" },
    );
    await waitFor(() => {
      expect(globalThis.document.activeElement).toBe(retriedUseThisButton);
    });

    fireEvent.keyDown(retriedDialog, { key: "Escape" });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    await waitFor(() => {
      expect(globalThis.document.activeElement).toBe(messageField);
    });
    expect(container.hasAttribute("inert")).toBe(false);
    expect(container.hasAttribute("aria-hidden")).toBe(false);
    expect(panelContent.hasAttribute("inert")).toBe(false);
    expect(panelContent.hasAttribute("aria-hidden")).toBe(false);
  });

  test("shows image preview action failures inside the dialog", async () => {
    actionMocks.generatePixiChattyImagePreview.mockResolvedValueOnce({
      ok: true,
      reply: "Review this image before I add it.",
      imageUrl: "data:image/png;base64,abc",
      previewToken: "preview-1",
      revisedPrompt: "A friendly tree",
    });
    actionMocks.acceptPixiChattyImagePreview.mockResolvedValueOnce({
      ok: false,
      error: "Could not save the generated image.",
    });

    render(
      <PixiChattyPanel
        projectId="project-1"
        document={createDefaultGameDocument()}
        onDocumentChange={vi.fn()}
      />,
    );

    fireEvent.change(screen.getByLabelText("Message Chatty"), {
      target: { value: "Draw a friendly tree prop" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    const dialog = await screen.findByRole("dialog", {
      name: "Generated image preview",
    });
    fireEvent.click(
      await within(dialog).findByRole("button", { name: "Use this" }),
    );

    expect((await within(dialog).findByRole("alert")).textContent).toBe(
      "Could not save the generated image.",
    );
  });

  test("shows safe validation feedback for invalid Chatty edits without changing the document", async () => {
    const onDocumentChange = vi.fn();
    actionMocks.sendPixiChattyMessage.mockResolvedValueOnce({
      ok: false,
      error: "That change did not fit this game.",
      validationFeedback: {
        title: "That change did not fit this game.",
        message:
          "Try a smaller change like changing the player, adding a treasure, or adding a forest path.",
        suggestions: [
          "Make the player faster.",
          "Add a treasure chest with a gem.",
        ],
      },
    } satisfies SendPixiChattyMessageResult);

    render(
      <PixiChattyPanel
        projectId="project-1"
        document={createDefaultGameDocument()}
        onDocumentChange={onDocumentChange}
      />,
    );

    fireEvent.change(screen.getByLabelText("Message Chatty"), {
      target: { value: "Add an impossible treasure chest" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    const feedback = await screen.findByRole("alert");

    expect(
      within(feedback).getByText("That change did not fit this game."),
    ).toBeTruthy();
    expect(
      within(feedback).getByText(
        "Try a smaller change like changing the player, adding a treasure, or adding a forest path.",
      ),
    ).toBeTruthy();
    expect(
      within(feedback).getByText("Add a treasure chest with a gem."),
    ).toBeTruthy();
    expect(screen.queryByText("operations[0]")).toBeNull();
    expect(onDocumentChange).not.toHaveBeenCalled();
  });

  test("shows young-profile guidance without changing the document", async () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Young Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "5-7",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected young arcade starter prompt creation.");
    }
    const onDocumentChange = vi.fn();
    actionMocks.sendPixiChattyMessage.mockResolvedValueOnce({
      ok: true,
      reply: "I kept this game comfortable and easy to follow.",
      document: outcome.document,
      responseDisposition: "unchanged",
    } satisfies SendPixiChattyMessageResult);

    render(
      <PixiChattyPanel
        projectId="project-1"
        document={outcome.document}
        onDocumentChange={onDocumentChange}
      />,
    );
    fireEvent.change(screen.getByLabelText("Message Chatty"), {
      target: { value: "Make the arcade harder" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    expect(
      await screen.findByText(
        "I kept this game comfortable and easy to follow.",
      ),
    ).toBeTruthy();
    expect(onDocumentChange).not.toHaveBeenCalled();
  });

  test("requires an explicit click before repairing a key-door validation issue", async () => {
    const currentDocument = createDefaultGameDocument();
    const repairedDocument = {
      ...currentDocument,
      title: "Repaired Key Door",
    } satisfies GameDocument;
    const onDocumentChange = vi.fn();
    actionMocks.sendPixiChattyMessage.mockResolvedValueOnce({
      ok: false,
      error: "The locked gate needs a reachable key.",
      validationFeedback: {
        title: "The locked gate needs a reachable key.",
        message:
          "The gate can only require a key if that key is placed in the same scene.",
        suggestions: ["Add one visible key pickup before locking the gate."],
        repair: {
          type: "missing-key-for-goal",
          label: "Add visible key",
        },
      },
    } satisfies SendPixiChattyMessageResult);
    actionMocks.repairPixiKeyDoorQuest.mockResolvedValueOnce({
      ok: true,
      reply: "I added a visible key for the locked gate.",
      document: repairedDocument,
      savedVersion: { versionId: "version-2", version: 2 },
    } satisfies RepairPixiKeyDoorQuestResult);

    render(
      <PixiChattyPanel
        projectId="project-1"
        document={currentDocument}
        expectedVersionId="version-1"
        onDocumentChange={onDocumentChange}
      />,
    );

    fireEvent.change(screen.getByLabelText("Message Chatty"), {
      target: { value: "Make this locked gate need a missing key" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    const repairButton = await screen.findByRole("button", {
      name: "Add visible key",
    });
    await waitFor(() => {
      expect((repairButton as HTMLButtonElement).disabled).toBe(false);
    });
    expect(actionMocks.repairPixiKeyDoorQuest).not.toHaveBeenCalled();
    expect(onDocumentChange).not.toHaveBeenCalled();

    fireEvent.click(repairButton);

    await waitFor(
      () => {
        expect(actionMocks.repairPixiKeyDoorQuest).toHaveBeenCalledWith(
          "project-1",
          currentDocument,
          null,
          null,
          "version-1",
        );
      },
      { timeout: 10000 },
    );
    expect(onDocumentChange).toHaveBeenCalledWith(repairedDocument, {
      versionId: "version-2",
      version: 2,
    });
    expect(
      await screen.findByText("I added a visible key for the locked gate."),
    ).toBeTruthy();
  }, 15000);

  test("passes saved version metadata after accepting a Pixi image preview", async () => {
    const nextDocument = {
      ...createDefaultGameDocument(),
      title: "Generated Mushroom Garden",
    } satisfies GameDocument;
    const onDocumentChange = vi.fn();
    actionMocks.generatePixiChattyImagePreview.mockResolvedValueOnce({
      ok: true,
      reply: "Review this image before I add it.",
      imageUrl: "data:image/png;base64,abc",
      previewToken: "preview-1",
      revisedPrompt: "A friendly mushroom",
    });
    actionMocks.acceptPixiChattyImagePreview.mockResolvedValueOnce({
      ok: true,
      reply: "I added the image to your Pixi game.",
      document: nextDocument,
      savedVersion: { versionId: "version-2", version: 2 },
    });

    render(
      <PixiChattyPanel
        projectId="project-1"
        document={createDefaultGameDocument()}
        onDocumentChange={onDocumentChange}
      />,
    );

    fireEvent.change(screen.getByLabelText("Message Chatty"), {
      target: { value: "Draw a friendly mushroom prop" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    const dialog = await screen.findByRole("dialog", {
      name: "Generated image preview",
    });
    fireEvent.click(
      await within(dialog).findByRole("button", { name: "Use this" }),
    );

    await waitFor(() => {
      expect(onDocumentChange).toHaveBeenCalledWith(nextDocument, {
        versionId: "version-2",
        version: 2,
      });
    });
  });
});
