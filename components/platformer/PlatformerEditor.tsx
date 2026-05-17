"use client";

import { HelpCircle, Maximize2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";

import {
  logPlatformerPlayModeEvent,
  savePlatformerConfig,
} from "@/app/(app)/games/[id]/legacyPlatformerActions";
import { Chatty } from "@/components/Chatty";
import { useEditorSessionId } from "@/components/sessions/EditorSessionProvider";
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

const CHATTY_CUSTOMIZATION_HELP = [
  "Character name",
  "Character color",
  "Character speed",
  "Jump height",
  "Background color",
  "Level names",
  "Add levels",
  "Coin count",
  "Platform count",
  "Door position",
  "Starting lives",
];

export function PlatformerEditor({
  projectId,
  initialConfig,
}: PlatformerEditorProps) {
  const activeSessionId = useEditorSessionId();
  const [config, setConfig] = useState(initialConfig);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [hasUnsavedManualChanges, setHasUnsavedManualChanges] = useState(false);
  const [isChattyPending, setIsChattyPending] = useState(false);
  const [isPlayMode, setIsPlayMode] = useState(false);
  const [isCustomizationHelpOpen, setIsCustomizationHelpOpen] = useState(false);
  const hasPendingEmbeddedPlayStartRef = useRef(false);
  const [isPending, startTransition] = useTransition();

  const firstLevel = config.levels[0];
  const isSessionReady = activeSessionId !== null;
  const isManualEditorDisabled =
    !isSessionReady || isPending || isChattyPending;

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
    if (!activeSessionId) {
      setSaveStatus("error");
      setError("Editor session is still starting.");
      return;
    }
    startTransition(async () => {
      setError(null);
      const result = await savePlatformerConfig(
        projectId,
        config,
        activeSessionId,
      );
      if (result.ok) {
        setSaveStatus("saved");
        setHasUnsavedManualChanges(false);
        toast.success("Game saved");
        return;
      }
      setSaveStatus("error");
      setError(result.error);
      toast.error("Save failed", { description: result.error });
    });
  }

  const enterPlayMode = useCallback(() => {
    document.body.dataset.platformerPlayMode = "true";
    setIsPlayMode(true);
    void logPlatformerPlayModeEvent(projectId, "play_started", activeSessionId);
  }, [activeSessionId, projectId]);

  const exitPlayMode = useCallback(() => {
    delete document.body.dataset.platformerPlayMode;
    setIsPlayMode(false);
    void logPlatformerPlayModeEvent(projectId, "play_ended", activeSessionId);
  }, [activeSessionId, projectId]);

  const handleEmbeddedPreviewPlayStarted = useCallback(() => {
    if (!activeSessionId) {
      hasPendingEmbeddedPlayStartRef.current = true;
      return;
    }
    void logPlatformerPlayModeEvent(projectId, "play_started", activeSessionId);
  }, [activeSessionId, projectId]);

  useEffect(() => {
    if (!activeSessionId || !hasPendingEmbeddedPlayStartRef.current) {
      return;
    }

    hasPendingEmbeddedPlayStartRef.current = false;
    void logPlatformerPlayModeEvent(projectId, "play_started", activeSessionId);
  }, [activeSessionId, projectId]);

  useEffect(() => {
    if (!isPlayMode) {
      return;
    }

    document.body.dataset.platformerPlayMode = "true";
    return () => {
      delete document.body.dataset.platformerPlayMode;
    };
  }, [isPlayMode]);

  useEffect(() => {
    if (!isPlayMode) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.code === "Escape") {
        exitPlayMode();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [exitPlayMode, isPlayMode]);

  return (
    <>
      <div
        className={
          isPlayMode ? "hidden" : "grid flex-1 grid-cols-1 gap-5 lg:grid-cols-5"
        }
      >
        <section
          data-testid="editor-preview-pane"
          aria-label="Game preview"
          className="border-border/70 bg-card flex min-h-[420px] items-center justify-center rounded-lg border shadow-sm lg:col-span-3"
        >
          <div className="flex h-full w-full flex-col gap-3 p-3 sm:p-4">
            <div className="flex justify-end">
              <Button
                type="button"
                onClick={enterPlayMode}
                disabled={!isSessionReady}
              >
                <Maximize2 data-icon="inline-start" />
                Play
              </Button>
            </div>
            <div className="min-h-0 flex-1">
              <PlatformerPreview
                active={!isPlayMode}
                config={config}
                onPlayStarted={handleEmbeddedPreviewPlayStarted}
              />
            </div>
          </div>
        </section>
        <section
          data-testid="editor-chatty-pane"
          aria-label="Chatty"
          className="border-border/70 bg-card relative flex min-h-[320px] flex-col gap-6 rounded-lg border p-4 shadow-sm lg:col-span-2"
        >
          <div className="absolute top-3 right-3 z-10">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Show Chatty customization options"
              aria-expanded={isCustomizationHelpOpen}
              aria-describedby={
                isCustomizationHelpOpen
                  ? "chatty-customization-help"
                  : undefined
              }
              onFocus={() => setIsCustomizationHelpOpen(true)}
              onBlur={() => setIsCustomizationHelpOpen(false)}
              onMouseEnter={() => setIsCustomizationHelpOpen(true)}
              onMouseLeave={() => setIsCustomizationHelpOpen(false)}
            >
              <HelpCircle />
            </Button>
            {isCustomizationHelpOpen ? (
              <div
                id="chatty-customization-help"
                role="tooltip"
                className="border-border/70 bg-popover text-popover-foreground absolute top-9 right-0 w-64 rounded-lg border p-3 text-xs shadow-lg"
              >
                <p className="mb-2 font-semibold">Chatty can customize:</p>
                <ul className="grid grid-cols-1 gap-1">
                  {CHATTY_CUSTOMIZATION_HELP.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
          <Chatty
            projectId={projectId}
            sessionId={activeSessionId}
            disabledReason={
              !isSessionReady
                ? "Editor session is still starting."
                : hasUnsavedManualChanges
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
          <div className="border-border/70 border-t pt-5">
            <h2 className="font-heading mb-3 text-base font-semibold">
              Manual tuning
            </h2>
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
              <div className="border-border/70 bg-muted/30 flex flex-wrap items-center gap-3 rounded-lg border p-3">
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
                  <p className="text-destructive text-sm font-medium">
                    {error}
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        </section>
      </div>

      {isPlayMode ? (
        <div
          data-testid="platformer-play-mode"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950 p-4"
        >
          <div className="h-full w-full max-w-[calc((100vh-5rem)*16/9)]">
            <PlatformerPreview config={config} />
          </div>
        </div>
      ) : null}
    </>
  );
}
