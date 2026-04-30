"use client";

import { useState, useTransition } from "react";

import { savePlatformerConfig } from "@/app/(app)/games/[id]/actions";
import { Chatty } from "@/components/Chatty";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { PlatformerConfig } from "@/lib/platformer/types";

import { PlatformerPreview } from "./PlatformerPreview";

type PlatformerEditorProps = {
  projectId: string;
  initialConfig: PlatformerConfig;
};

type SaveStatus = "idle" | "saved" | "error";

export function PlatformerEditor({
  projectId,
  initialConfig,
}: PlatformerEditorProps) {
  const [config, setConfig] = useState(initialConfig);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [hasUnsavedManualChanges, setHasUnsavedManualChanges] = useState(false);
  const [isChattyPending, setIsChattyPending] = useState(false);
  const [isPending, startTransition] = useTransition();

  const firstLevel = config.levels[0];
  const isManualEditorDisabled = isPending || isChattyPending;

  function updateFirstLevelName(name: string) {
    setSaveStatus("idle");
    setError(null);
    setHasUnsavedManualChanges(true);
    setConfig((current) => ({
      ...current,
      levels: current.levels.map((level, index) =>
        index === 0 ? { ...level, name } : level,
      ),
    }));
  }

  function updateCharacterColor(color: string) {
    setSaveStatus("idle");
    setError(null);
    setHasUnsavedManualChanges(true);
    setConfig((current) => ({
      ...current,
      character: { ...current.character, color },
    }));
  }

  function handleSave() {
    startTransition(async () => {
      setError(null);
      const result = await savePlatformerConfig(projectId, config);
      if (result.ok) {
        setSaveStatus("saved");
        setHasUnsavedManualChanges(false);
        return;
      }
      setSaveStatus("error");
      setError(result.error);
    });
  }

  return (
    <div className="grid flex-1 grid-cols-1 gap-4 lg:grid-cols-5">
      <section
        data-testid="editor-preview-pane"
        aria-label="Game preview"
        className="bg-muted flex min-h-[420px] items-center justify-center rounded-lg border lg:col-span-3"
      >
        <PlatformerPreview config={config} />
      </section>
      <section
        data-testid="editor-chatty-pane"
        aria-label="Chatty"
        className="flex min-h-[320px] flex-col gap-6 rounded-lg border p-4 lg:col-span-2"
      >
        <Chatty
          projectId={projectId}
          disabledReason={
            hasUnsavedManualChanges
              ? "Save manual changes before asking Chatty."
              : isPending
                ? "Wait for the current save to finish."
                : null
          }
          onConfigChange={(nextConfig) => {
            setConfig(nextConfig);
            setSaveStatus("saved");
            setHasUnsavedManualChanges(false);
            setError(null);
          }}
          onPendingChange={setIsChattyPending}
        />
        <div className="border-t pt-5">
          <h2 className="mb-3 text-sm font-semibold">Manual tuning</h2>
          <div className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="level-1-name">Level 1 name</Label>
              <Input
                id="level-1-name"
                value={firstLevel?.name ?? ""}
                disabled={isManualEditorDisabled}
                onChange={(event) => updateFirstLevelName(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="character-color">Character color</Label>
              <Input
                id="character-color"
                type="color"
                value={config.character.color}
                disabled={isManualEditorDisabled}
                onChange={(event) => updateCharacterColor(event.target.value)}
                className="h-10 p-1"
              />
            </div>
            <div className="flex items-center gap-3">
              <Button
                type="button"
                onClick={handleSave}
                disabled={isManualEditorDisabled}
              >
                {isPending ? "Saving" : "Save"}
              </Button>
              {saveStatus === "saved" ? (
                <p className="text-sm font-medium text-emerald-700">Saved</p>
              ) : null}
              {saveStatus === "error" && error ? (
                <p className="text-destructive text-sm font-medium">{error}</p>
              ) : null}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
