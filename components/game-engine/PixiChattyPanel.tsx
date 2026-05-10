"use client";

import { type FormEvent, useState, useTransition } from "react";

import { sendPixiChattyMessage } from "@/app/(app)/games/[id]/actions";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { GameDocument } from "@/lib/game-engine/types";

type ChatMessage = {
  id: string;
  role: "user" | "chatty";
  text: string;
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
    </section>
  );
}
