"use client";

import Image from "next/image";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import {
  acceptChattyImagePreview,
  generateChattyImagePreview,
  rejectChattyImagePreview,
  sendChattyMessage,
} from "@/app/(app)/games/[id]/legacyPlatformerActions";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { isChattyImageRequest } from "@/lib/chatty/imageIntent";
import type { PlatformerConfig } from "@/lib/platformer/types";

type ChatMessage = {
  id: string;
  role: "user" | "chatty";
  text: string;
};

type ChattyProps = {
  projectId: string;
  sessionId?: string | null;
  onConfigChange: (config: PlatformerConfig) => void;
  disabledReason?: string | null;
  onPendingChange?: (isPending: boolean) => void;
};

type ImagePreview = {
  prompt: string;
  imageUrl: string;
  previewToken: string;
  revisedPrompt?: string;
};

const SUGGESTED_PROMPTS = [
  "Change the background color to pink",
  "Make the character move faster",
  "Make the character jump higher",
  "Draw a turtle wearing a hat to use for the character",
];

export function Chatty({
  projectId,
  sessionId = null,
  onConfigChange,
  disabledReason = null,
  onPendingChange,
}: ChattyProps) {
  const [prompt, setPrompt] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [imagePreview, setImagePreview] = useState<ImagePreview | null>(null);
  const [isPending, startTransition] = useTransition();

  function requestImagePreview(imagePrompt: string, appendTranscript: boolean) {
    setError(null);
    onPendingChange?.(true);
    startTransition(async () => {
      try {
        const result = await generateChattyImagePreview(
          projectId,
          imagePrompt,
          sessionId,
        );
        if (!result.ok) {
          if (result.debugError) {
            console.error("Chatty image generation failed", result.debugError);
          }
          setError(result.error);
          toast.error("Image generation failed", { description: result.error });
          return;
        }

        if (appendTranscript) {
          setMessages((current) => [
            ...current,
            { id: crypto.randomUUID(), role: "user", text: imagePrompt },
            { id: crypto.randomUUID(), role: "chatty", text: result.reply },
          ]);
        }
        setImagePreview({
          prompt: imagePrompt,
          imageUrl: result.imageUrl,
          previewToken: result.previewToken,
          revisedPrompt: result.revisedPrompt,
        });
        setPrompt("");
      } finally {
        onPendingChange?.(false);
      }
    });
  }

  function rejectCurrentImagePreview() {
    const current = imagePreview;
    if (!current) {
      return Promise.resolve();
    }
    return rejectChattyImagePreview(
      projectId,
      current.previewToken,
      sessionId,
    ).catch((error: unknown) => {
      console.error("Chatty image rejection failed", error);
    });
  }

  function cancelImagePreview() {
    if (!imagePreview) {
      return;
    }
    setError(null);
    onPendingChange?.(true);
    startTransition(async () => {
      try {
        await rejectCurrentImagePreview();
        setImagePreview(null);
      } finally {
        onPendingChange?.(false);
      }
    });
  }

  function retryImagePreview() {
    const current = imagePreview;
    if (!current) {
      return;
    }
    setError(null);
    onPendingChange?.(true);
    startTransition(async () => {
      try {
        await rejectCurrentImagePreview();
        const result = await generateChattyImagePreview(
          projectId,
          current.prompt,
          sessionId,
        );
        if (!result.ok) {
          if (result.debugError) {
            console.error("Chatty image generation failed", result.debugError);
          }
          setError(result.error);
          toast.error("Image generation failed", { description: result.error });
          return;
        }
        setImagePreview({
          prompt: current.prompt,
          imageUrl: result.imageUrl,
          previewToken: result.previewToken,
          revisedPrompt: result.revisedPrompt,
        });
      } finally {
        onPendingChange?.(false);
      }
    });
  }

  function acceptImagePreview() {
    if (!imagePreview) {
      return;
    }

    setError(null);
    onPendingChange?.(true);
    startTransition(async () => {
      try {
        const result = await acceptChattyImagePreview(
          projectId,
          imagePreview.previewToken,
          sessionId,
        );
        if (!result.ok) {
          setError(result.error);
          return;
        }

        setMessages((current) => [
          ...current,
          { id: crypto.randomUUID(), role: "chatty", text: result.reply },
        ]);
        onConfigChange(result.config);
        setImagePreview(null);
      } finally {
        onPendingChange?.(false);
      }
    });
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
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
    if (isChattyImageRequest(trimmedPrompt)) {
      requestImagePreview(trimmedPrompt, true);
      return;
    }

    onPendingChange?.(true);
    startTransition(async () => {
      try {
        const result = await sendChattyMessage(
          projectId,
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
        onConfigChange(result.config);
        setPrompt("");
      } finally {
        onPendingChange?.(false);
      }
    });
  }

  const isDisabled = isPending || disabledReason !== null;
  const showSuggestedPrompts = prompt.length === 0 && !isDisabled;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="font-heading text-xl font-semibold tracking-normal">
          Chatty
        </h2>
        <p className="text-muted-foreground text-sm">
          Ask for a game change. Chatty applies safe edits to your game.
        </p>
        {disabledReason ? (
          <p className="text-destructive mt-2 text-sm font-medium">
            {disabledReason}
          </p>
        ) : null}
      </div>

      <div
        aria-label="Chatty transcript"
        className="border-border/70 bg-muted/30 flex min-h-40 flex-col gap-3 rounded-lg border p-3"
      >
        {messages.length > 0
          ? messages.map((message) => (
              <div
                key={message.id}
                className={
                  message.role === "user"
                    ? "border-border/70 bg-background ml-8 rounded-lg border px-3 py-2 text-sm shadow-sm"
                    : "bg-primary text-primary-foreground mr-8 rounded-lg px-3 py-2 text-sm shadow-sm"
                }
              >
                {message.text}
              </div>
            ))
          : null}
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
          <Label htmlFor="chatty-message">Message Chatty</Label>
          <Textarea
            id="chatty-message"
            value={prompt}
            disabled={isDisabled}
            onChange={(event) => setPrompt(event.target.value)}
            placeholder="Ask Chatty to change something..."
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="chatty-image-preview-title"
            className="border-border/70 bg-background w-full max-w-md rounded-lg border p-4 shadow-xl"
          >
            <div className="space-y-3">
              <div>
                <h3
                  id="chatty-image-preview-title"
                  className="font-heading text-base font-semibold"
                >
                  Generated image preview
                </h3>
                <p className="text-muted-foreground text-sm">
                  {imagePreview.revisedPrompt ?? imagePreview.prompt}
                </p>
              </div>
              <div className="border-border/70 bg-muted/30 flex aspect-square items-center justify-center overflow-hidden rounded-lg border">
                <Image
                  src={imagePreview.imageUrl}
                  alt="Generated character preview"
                  width={512}
                  height={512}
                  unoptimized
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  disabled={isPending}
                  onClick={acceptImagePreview}
                >
                  {isPending ? "Saving" : "Use this"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={isPending}
                  onClick={retryImagePreview}
                >
                  {isPending ? "Drawing" : "Try again"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={isPending}
                  onClick={cancelImagePreview}
                >
                  Cancel
                </Button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
