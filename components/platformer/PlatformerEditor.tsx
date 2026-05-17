"use client";

import { HelpCircle, Maximize2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { logPlatformerPlayModeEvent } from "@/app/(app)/games/[id]/legacyPlatformerActions";
import { Chatty } from "@/components/Chatty";
import { useEditorSessionId } from "@/components/sessions/EditorSessionProvider";
import { Button } from "@/components/ui/button";
import type { PlatformerConfig } from "@/lib/platformer/types";

import { PlatformerPreview } from "./PlatformerPreview";

type PlatformerEditorProps = {
  projectId: string;
  initialConfig: PlatformerConfig;
};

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
  const [isChattyPending, setIsChattyPending] = useState(false);
  const [isPlayMode, setIsPlayMode] = useState(false);
  const [isCustomizationHelpOpen, setIsCustomizationHelpOpen] = useState(false);
  const hasPendingEmbeddedPlayStartRef = useRef(false);

  const isSessionReady = activeSessionId !== null;
  const isChattyDisabled = !isSessionReady || isChattyPending;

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
              !isSessionReady ? "Editor session is still starting." : null
            }
            onConfigChange={(nextConfig) => {
              setConfig(nextConfig);
            }}
            onPendingChange={setIsChattyPending}
          />
          {isChattyDisabled && isSessionReady ? (
            <p className="text-muted-foreground border-border/70 border-t pt-5 text-sm">
              Chatty is applying your last request.
            </p>
          ) : null}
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
