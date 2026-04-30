"use client";

import { useState, useTransition } from "react";

import { sendChattyMessage } from "@/app/(app)/games/[id]/actions";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { PlatformerConfig } from "@/lib/platformer/types";

type ChatMessage = {
  id: string;
  role: "user" | "chatty";
  text: string;
};

type ChattyProps = {
  projectId: string;
  onConfigChange: (config: PlatformerConfig) => void;
  disabledReason?: string | null;
  onPendingChange?: (isPending: boolean) => void;
};

export function Chatty({
  projectId,
  onConfigChange,
  disabledReason = null,
  onPendingChange,
}: ChattyProps) {
  const [prompt, setPrompt] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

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
    onPendingChange?.(true);
    startTransition(async () => {
      try {
        const result = await sendChattyMessage(projectId, trimmedPrompt);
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

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="text-lg font-semibold">Chatty</h2>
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
        className="bg-muted/40 flex min-h-40 flex-col gap-3 rounded-md border p-3"
      >
        {messages.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            Try: make the character blue.
          </p>
        ) : (
          messages.map((message) => (
            <div
              key={message.id}
              className={
                message.role === "user"
                  ? "bg-background ml-8 rounded-md border px-3 py-2 text-sm"
                  : "bg-primary text-primary-foreground mr-8 rounded-md px-3 py-2 text-sm"
              }
            >
              {message.text}
            </div>
          ))
        )}
      </div>

      <form className="space-y-3" onSubmit={handleSubmit}>
        <div className="space-y-2">
          <Label htmlFor="chatty-message">Message Chatty</Label>
          <Textarea
            id="chatty-message"
            value={prompt}
            disabled={isDisabled}
            onChange={(event) => setPrompt(event.target.value)}
            placeholder="make the character blue"
          />
        </div>
        <div className="flex items-center gap-3">
          <Button type="submit" disabled={isDisabled}>
            {isPending ? "Sending" : "Send"}
          </Button>
          {error ? (
            <p className="text-destructive text-sm font-medium">{error}</p>
          ) : null}
        </div>
      </form>
    </div>
  );
}
