"use client";

import { type FormEvent, useState, useTransition } from "react";

import {
  acceptPixiChattyImagePreview,
  generatePixiChattyImagePreview,
  rejectPixiChattyImagePreview,
  sendPixiChattyMessage,
} from "@/app/(app)/games/[id]/actions";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { GameDocument } from "@/lib/game-engine/types";

type ChatMessage = {
  id: string;
  role: "user" | "chatty";
  text: string;
};

type ImagePreview = {
  imageUrl: string;
  previewToken: string;
  prompt: string;
  revisedPrompt?: string;
};

type PixiChattyPanelProps = {
  projectId: string;
  document: GameDocument;
  sessionId?: string | null;
  disabledReason?: string | null;
  onDocumentChange: (document: GameDocument) => void;
  onPendingChange?: (isPending: boolean) => void;
};

const SUGGESTED_PROMPTS = [
  "Make the character move faster",
  "Make the character jump higher",
  "Add a treasure chest with a gem",
  "Add a night forest",
];

export function PixiChattyPanel({
  projectId,
  document,
  sessionId = null,
  disabledReason = null,
  onDocumentChange,
  onPendingChange,
}: PixiChattyPanelProps) {
  const [prompt, setPrompt] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [imagePreview, setImagePreview] = useState<ImagePreview | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabledReason) {
      return;
    }

    const trimmedPrompt = prompt.trim();
    if (!trimmedPrompt) {
      setError("Ask Chatty for a change first.");
      return;
    }

    setError(null);
    onPendingChange?.(true);
    startTransition(async () => {
      try {
        if (isImagePrompt(trimmedPrompt)) {
          const result = await generatePixiChattyImagePreview(
            projectId,
            trimmedPrompt,
            sessionId,
          );
          if (!result.ok) {
            setError(result.error);
            return;
          }

          setImagePreview({
            imageUrl: result.imageUrl,
            previewToken: result.previewToken,
            prompt: trimmedPrompt,
            revisedPrompt: result.revisedPrompt,
          });
          return;
        }

        const result = await sendPixiChattyMessage(
          projectId,
          document,
          trimmedPrompt,
          sessionId,
        );
        if (!result.ok) {
          setError(result.error);
          return;
        }

        setMessages((current) => [
          ...current,
          { id: crypto.randomUUID(), role: "user", text: trimmedPrompt },
          { id: crypto.randomUUID(), role: "chatty", text: result.reply },
        ]);
        if (result.responseDisposition === "accepted") {
          onDocumentChange(result.document);
        }
        setPrompt("");
      } finally {
        onPendingChange?.(false);
      }
    });
  }

  function handleAcceptImagePreview() {
    const current = imagePreview;
    if (!current) {
      return;
    }

    setError(null);
    onPendingChange?.(true);
    startTransition(async () => {
      try {
        const result = await acceptPixiChattyImagePreview(
          projectId,
          current.previewToken,
          document,
          sessionId,
        );
        if (!result.ok) {
          setError(result.error);
          return;
        }

        setMessages((messages) => [
          ...messages,
          { id: crypto.randomUUID(), role: "user", text: current.prompt },
          { id: crypto.randomUUID(), role: "chatty", text: result.reply },
        ]);
        setImagePreview(null);
        setPrompt("");
        onDocumentChange(result.document);
      } finally {
        onPendingChange?.(false);
      }
    });
  }

  async function rejectCurrentImagePreview(current: ImagePreview | null) {
    if (!current) {
      return { ok: true } as const;
    }

    try {
      return await rejectPixiChattyImagePreview(
        projectId,
        current.previewToken,
        sessionId,
      );
    } catch (error: unknown) {
      console.error("Pixi Chatty image rejection failed", error);
      return { ok: false, error: "Could not clean up the preview." } as const;
    }
  }

  function handleRetryImagePreview() {
    const current = imagePreview;
    if (!current) {
      return;
    }

    setError(null);
    onPendingChange?.(true);
    startTransition(async () => {
      try {
        const rejected = await rejectCurrentImagePreview(current);
        if (!rejected.ok) {
          setError(rejected.error);
          return;
        }

        const result = await generatePixiChattyImagePreview(
          projectId,
          current.prompt,
          sessionId,
        );
        if (!result.ok) {
          setImagePreview(null);
          setError(result.error);
          return;
        }

        setImagePreview({
          imageUrl: result.imageUrl,
          previewToken: result.previewToken,
          prompt: current.prompt,
          revisedPrompt: result.revisedPrompt,
        });
      } finally {
        onPendingChange?.(false);
      }
    });
  }

  function handleRejectImagePreview() {
    const current = imagePreview;
    if (!current) {
      return;
    }

    setError(null);
    onPendingChange?.(true);
    startTransition(async () => {
      try {
        const result = await rejectCurrentImagePreview(current);
        if (!result.ok) {
          setError(result.error);
          return;
        }

        setImagePreview(null);
      } finally {
        onPendingChange?.(false);
      }
    });
  }

  const isDisabled = isPending || disabledReason !== null;
  const showSuggestedPrompts = prompt.length === 0 && !isDisabled;

  return (
    <section
      aria-label="Chatty"
      data-testid="editor-chatty-pane"
      className="flex flex-col gap-3"
    >
      <h2 className="font-heading text-lg font-semibold tracking-normal">
        Chatty
      </h2>
      {disabledReason ? (
        <p className="text-destructive text-sm font-medium">{disabledReason}</p>
      ) : null}

      <div
        aria-label="Chatty transcript"
        className="border-border/70 bg-muted/20 flex min-h-32 flex-col gap-2 rounded-lg border p-3"
      >
        {messages.map((message) => (
          <div
            key={message.id}
            className={
              message.role === "user"
                ? "border-border/70 bg-background ml-6 rounded-md border px-3 py-2 text-sm"
                : "bg-primary text-primary-foreground mr-6 rounded-md px-3 py-2 text-sm"
            }
          >
            {message.text}
          </div>
        ))}
        {showSuggestedPrompts ? (
          <div className="flex flex-wrap gap-2">
            {SUGGESTED_PROMPTS.map((suggestedPrompt) => (
              <Button
                key={suggestedPrompt}
                type="button"
                variant="outline"
                size="sm"
                disabled={isDisabled}
                className="rounded-full"
                onClick={() => setPrompt(suggestedPrompt)}
              >
                {suggestedPrompt}
              </Button>
            ))}
          </div>
        ) : null}
      </div>

      <form className="space-y-3" onSubmit={handleSubmit}>
        <div className="space-y-2">
          <Label htmlFor="pixi-chatty-message">Message Chatty</Label>
          <Textarea
            id="pixi-chatty-message"
            value={prompt}
            disabled={isDisabled}
            onChange={(event) => setPrompt(event.target.value)}
            placeholder="Ask Chatty to change the game"
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={isDisabled}>
            {isPending ? "Sending" : "Send"}
          </Button>
          {error ? (
            <p className="text-destructive text-sm font-medium">{error}</p>
          ) : null}
        </div>
      </form>
      {imagePreview ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pixi-chatty-image-preview-title"
          className="bg-background border-border fixed inset-6 z-50 flex flex-col gap-4 rounded-lg border p-4 shadow-lg md:inset-auto md:right-8 md:bottom-8 md:w-96"
        >
          <div>
            <h3
              id="pixi-chatty-image-preview-title"
              className="font-heading text-lg font-semibold tracking-normal"
            >
              Generated image preview
            </h3>
            <p className="text-muted-foreground text-sm">
              {imagePreview.revisedPrompt ?? imagePreview.prompt}
            </p>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imagePreview.imageUrl}
            alt="Generated image preview"
            className="bg-muted h-48 w-full rounded-md object-contain"
          />
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={handleRetryImagePreview}
            >
              {isPending ? "Drawing" : "Try again"}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={handleRejectImagePreview}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={isPending}
              onClick={handleAcceptImagePreview}
            >
              {isPending ? "Saving" : "Use this"}
            </Button>
          </div>
        </div>
      ) : null}
    </section>
  );
}

const isImagePrompt = (prompt: string): boolean =>
  /\b(draw|image|picture|sprite|prop|asset)\b/i.test(prompt);
