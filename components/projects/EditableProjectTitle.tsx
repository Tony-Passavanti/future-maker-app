"use client";

import { Pencil } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";

import { renameProject } from "@/app/(app)/games/[id]/actions";
import { Input } from "@/components/ui/input";

type EditableProjectTitleProps = {
  projectId: string;
  initialName: string;
};

export function EditableProjectTitle({
  projectId,
  initialName,
}: EditableProjectTitleProps) {
  const [name, setName] = useState(initialName);
  const [draft, setDraft] = useState(initialName);
  const [isEditing, setIsEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isEditing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [isEditing]);

  function startEditing() {
    setDraft(name);
    setError(null);
    setIsEditing(true);
  }

  function cancel() {
    setDraft(name);
    setError(null);
    setIsEditing(false);
  }

  function commit() {
    if (isPending) return;
    const trimmed = draft.trim();
    if (trimmed === name) {
      setIsEditing(false);
      return;
    }
    if (trimmed.length === 0) {
      setError("Name cannot be empty.");
      return;
    }
    startTransition(async () => {
      const result = await renameProject(projectId, trimmed);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setName(trimmed);
      setError(null);
      setIsEditing(false);
    });
  }

  if (isEditing) {
    return (
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <Input
            ref={inputRef}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={commit}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                commit();
              } else if (event.key === "Escape") {
                event.preventDefault();
                cancel();
              }
            }}
            disabled={isPending}
            aria-label="Game name"
            maxLength={80}
            className="font-heading h-12 max-w-xl text-3xl font-bold tracking-normal"
          />
        </div>
        {error ? (
          <p className="text-destructive text-sm" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <h1 className="font-heading min-w-0 flex-1 break-words text-3xl font-bold tracking-normal">
        {name}
      </h1>
      <button
        type="button"
        onClick={startEditing}
        title="Edit Name"
        aria-label="Edit Name"
        className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        <Pencil className="size-4" />
      </button>
    </div>
  );
}
