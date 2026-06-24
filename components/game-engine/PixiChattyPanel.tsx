"use client";

import {
  Bot,
  Check,
  Image as ImageIcon,
  RefreshCcw,
  Send,
  Sparkles,
  User,
  Wrench,
  X,
} from "lucide-react";
import {
  type FormEvent,
  type KeyboardEvent,
  useLayoutEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import { createPortal } from "react-dom";

import {
  acceptPixiChattyImagePreview,
  generatePixiChattyImagePreview,
  rejectPixiChattyImagePreview,
  repairPixiKeyDoorQuest,
  sendPixiChattyMessage,
  type PixiChattyValidationFeedback,
} from "@/app/(app)/games/[id]/actions";
import { Button, buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ImagePreviewAssetKind } from "@/lib/chatty/imageAssetKinds";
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
  assetKind: ImagePreviewAssetKind;
  revisedPrompt?: string;
};

type SavedDocumentVersion = {
  versionId: string;
  version: number;
};

type PixiChattyPanelProps = {
  projectId: string;
  document: GameDocument;
  sessionId?: string | null;
  disabledReason?: string | null;
  onDocumentChange: (
    document: GameDocument,
    savedVersion?: SavedDocumentVersion,
  ) => void;
  onPendingChange?: (isPending: boolean) => void;
};

const DEFAULT_SUGGESTED_PROMPTS = [
  "Make the character move faster",
  "Make the character jump higher",
  "Add a treasure chest with a gem",
  "Add a night forest",
];

type ArcadeSuggestedPromptRequirement =
  | "catchObject"
  | "avoidObject"
  | "spawner";

type ArcadeSuggestedPromptTemplate = {
  text: string;
  requirements?: readonly ArcadeSuggestedPromptRequirement[];
};

const ARCADE_SUGGESTED_PROMPT_TEMPLATE: readonly ArcadeSuggestedPromptTemplate[] =
  [
    { text: "Make the arcade easier", requirements: [] },
    { text: "Add 5 lives", requirements: [] },
    {
      text: "Make {catchObject} be cupcakes",
      requirements: ["catchObject"],
    },
    {
      text: "Make {avoidObject} spawn slower",
      requirements: ["avoidObject", "spawner"],
    },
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
  const [validationFeedback, setValidationFeedback] =
    useState<PixiChattyValidationFeedback | null>(null);
  const [imagePreview, setImagePreview] = useState<ImagePreview | null>(null);
  const [isRepairPending, setIsRepairPending] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [dialogPortalElement] = useState<HTMLDivElement | null>(() => {
    if (typeof globalThis.document === "undefined") {
      return null;
    }

    const portalElement = globalThis.document.createElement("div");
    portalElement.setAttribute("data-pixi-chatty-image-dialog-root", "");
    return portalElement;
  });
  const panelContentRef = useRef<HTMLDivElement | null>(null);
  const imageDialogRef = useRef<HTMLDivElement | null>(null);
  const useImageButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const shouldRestoreFocusRef = useRef(false);

  useLayoutEffect(() => {
    if (!imagePreview) {
      return;
    }

    if (!previousFocusRef.current) {
      const activeElement =
        globalThis.document.activeElement instanceof HTMLElement
          ? globalThis.document.activeElement
          : null;
      const messageField = globalThis.document.getElementById(
        "pixi-chatty-message",
      );
      previousFocusRef.current =
        messageField ??
        (activeElement && activeElement !== globalThis.document.body
          ? activeElement
          : null);
    }

    if (!dialogPortalElement) {
      return;
    }

    globalThis.document.body.append(dialogPortalElement);

    const hiddenSiblings = Array.from(globalThis.document.body.children)
      .filter((element) => element !== dialogPortalElement)
      .map((element) => ({
        element: element as HTMLElement & { inert?: boolean },
        ariaHidden: element.getAttribute("aria-hidden"),
        inert: Boolean((element as HTMLElement & { inert?: boolean }).inert),
      }));

    for (const { element } of hiddenSiblings) {
      element.setAttribute("aria-hidden", "true");
      element.setAttribute("inert", "");
      element.inert = true;
    }

    queueMicrotask(() => {
      (useImageButtonRef.current ?? imageDialogRef.current)?.focus();
    });

    return () => {
      for (const { element, ariaHidden, inert } of hiddenSiblings) {
        if (ariaHidden === null) {
          element.removeAttribute("aria-hidden");
        } else {
          element.setAttribute("aria-hidden", ariaHidden);
        }
        if (inert) {
          element.setAttribute("inert", "");
        } else {
          element.removeAttribute("inert");
        }
        element.inert = inert;
      }
      if (dialogPortalElement.parentElement) {
        dialogPortalElement.remove();
      }
    };
  }, [dialogPortalElement, imagePreview]);

  useLayoutEffect(() => {
    if (imagePreview || isPending || !shouldRestoreFocusRef.current) {
      return;
    }

    const focusTarget =
      previousFocusRef.current &&
      previousFocusRef.current !== globalThis.document.body
        ? previousFocusRef.current
        : globalThis.document.getElementById("pixi-chatty-message");

    shouldRestoreFocusRef.current = false;
    if (focusTarget && globalThis.document.contains(focusTarget)) {
      focusTarget.focus();
    }
    previousFocusRef.current = null;
  }, [imagePreview, isPending]);

  function clearFeedback() {
    setError(null);
    setValidationFeedback(null);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabledReason) {
      return;
    }

    const trimmedPrompt = prompt.trim();
    if (!trimmedPrompt) {
      setValidationFeedback(null);
      setError("Ask Chatty for a change first.");
      return;
    }

    clearFeedback();
    onPendingChange?.(true);
    startTransition(async () => {
      try {
        const assetKind = imageAssetKindForPrompt(document, trimmedPrompt);
        if (shouldGenerateImagePreview(document, trimmedPrompt, assetKind)) {
          const result = await generatePixiChattyImagePreview(
            projectId,
            trimmedPrompt,
            sessionId,
            assetKind,
          );
          if (!result.ok) {
            setError(result.error);
            return;
          }

          setImagePreview({
            imageUrl: result.imageUrl,
            previewToken: result.previewToken,
            prompt: trimmedPrompt,
            assetKind,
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
          if (result.validationFeedback) {
            setValidationFeedback(result.validationFeedback);
          } else {
            setError(result.error);
          }
          return;
        }

        setMessages((current) => [
          ...current,
          { id: crypto.randomUUID(), role: "user", text: trimmedPrompt },
          { id: crypto.randomUUID(), role: "chatty", text: result.reply },
        ]);
        if (result.responseDisposition === "accepted") {
          onDocumentChange(result.document, result.savedVersion);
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

    clearFeedback();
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
        requestFocusRestoreAfterImagePreviewCloses();
        setImagePreview(null);
        setPrompt("");
        onDocumentChange(result.document, result.savedVersion);
      } finally {
        onPendingChange?.(false);
      }
    });
  }

  async function handleRepairKeyDoorQuest() {
    const repairProposal = validationFeedback?.repair?.proposal ?? null;
    clearFeedback();
    setIsRepairPending(true);
    onPendingChange?.(true);
    try {
      const result = await repairPixiKeyDoorQuest(
        projectId,
        document,
        repairProposal,
        sessionId,
      );
      if (!result.ok) {
        if (result.validationFeedback) {
          setValidationFeedback(result.validationFeedback);
        } else {
          setError(result.error);
        }
        return;
      }

      setMessages((current) => [
        ...current,
        { id: crypto.randomUUID(), role: "chatty", text: result.reply },
      ]);
      onDocumentChange(result.document, result.savedVersion);
    } finally {
      setIsRepairPending(false);
      onPendingChange?.(false);
    }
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

    clearFeedback();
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
          current.assetKind,
        );
        if (!result.ok) {
          requestFocusRestoreAfterImagePreviewCloses();
          setImagePreview(null);
          setError(result.error);
          return;
        }

        setImagePreview({
          imageUrl: result.imageUrl,
          previewToken: result.previewToken,
          prompt: current.prompt,
          assetKind: current.assetKind,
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

    clearFeedback();
    onPendingChange?.(true);
    startTransition(async () => {
      try {
        const result = await rejectCurrentImagePreview(current);
        if (!result.ok) {
          setError(result.error);
          return;
        }

        requestFocusRestoreAfterImagePreviewCloses();
        setImagePreview(null);
      } finally {
        onPendingChange?.(false);
      }
    });
  }

  function requestFocusRestoreAfterImagePreviewCloses(): void {
    shouldRestoreFocusRef.current = true;
  }

  function handleImagePreviewKeyDown(
    event: KeyboardEvent<HTMLDivElement>,
  ): void {
    if (event.key === "Escape" && !isPending) {
      event.preventDefault();
      handleRejectImagePreview();
      return;
    }

    if (event.key !== "Tab") {
      return;
    }

    const focusableElements = getFocusableDialogElements(
      imageDialogRef.current,
    );
    if (focusableElements.length === 0) {
      event.preventDefault();
      imageDialogRef.current?.focus();
      return;
    }

    const firstElement = focusableElements[0];
    const lastElement = focusableElements.at(-1);
    if (!lastElement) {
      return;
    }

    if (event.shiftKey && globalThis.document.activeElement === firstElement) {
      event.preventDefault();
      lastElement.focus();
      return;
    }

    if (!event.shiftKey && globalThis.document.activeElement === lastElement) {
      event.preventDefault();
      firstElement.focus();
    }
  }

  const isDisabled = isPending || isRepairPending || disabledReason !== null;
  const showSuggestedPrompts = prompt.length === 0 && !isDisabled;
  const suggestedPrompts = suggestedPromptsForDocument(document);
  const hasMessages = messages.length > 0;

  return (
    <section
      aria-label="Chatty"
      data-testid="editor-chatty-pane"
      className="flex min-h-0 flex-1 flex-col gap-4"
    >
      <div
        ref={panelContentRef}
        data-testid="pixi-chatty-panel-content"
        className="contents"
      >
        <div className="flex items-start gap-3">
          <div className="bg-primary/10 text-primary flex size-9 shrink-0 items-center justify-center rounded-lg">
            <Sparkles className="size-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="font-heading text-lg font-semibold tracking-normal">
              Chatty
            </h2>
            <p className="text-muted-foreground text-sm">
              Describe one change, then check the live game preview.
            </p>
          </div>
        </div>

        {disabledReason ? (
          <p
            role="status"
            className="border-destructive/30 bg-destructive/5 text-destructive rounded-lg border px-3 py-2 text-sm font-medium"
          >
            {disabledReason}
          </p>
        ) : null}

        <div
          role="log"
          aria-label="Chatty conversation"
          aria-live="polite"
          className="border-border/70 bg-muted/20 flex min-h-48 flex-col justify-end gap-3 rounded-lg border p-3"
        >
          {hasMessages ? (
            messages.map((message) => (
              <div
                key={message.id}
                className={
                  message.role === "user"
                    ? "ml-8 flex min-w-0 items-start gap-2 self-end"
                    : "mr-8 flex min-w-0 items-start gap-2 self-start"
                }
              >
                {message.role === "chatty" ? (
                  <span className="bg-primary text-primary-foreground flex size-7 shrink-0 items-center justify-center rounded-full">
                    <Bot className="size-3.5" aria-hidden="true" />
                  </span>
                ) : null}
                <span className="sr-only">
                  {message.role === "user" ? "You:" : "Chatty:"}
                </span>
                <p
                  className={
                    message.role === "user"
                      ? "border-border/70 bg-background min-w-0 rounded-lg border px-3 py-2 text-sm [overflow-wrap:anywhere] break-words shadow-sm"
                      : "bg-primary text-primary-foreground min-w-0 rounded-lg px-3 py-2 text-sm [overflow-wrap:anywhere] break-words shadow-sm"
                  }
                >
                  {message.text}
                </p>
                {message.role === "user" ? (
                  <span className="border-border/70 bg-background flex size-7 shrink-0 items-center justify-center rounded-full border">
                    <User className="size-3.5" aria-hidden="true" />
                  </span>
                ) : null}
              </div>
            ))
          ) : (
            <div className="text-muted-foreground flex min-h-32 flex-col items-center justify-center gap-2 text-center">
              <span className="border-border/70 bg-background flex size-10 items-center justify-center rounded-full border">
                <Bot className="text-primary size-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-foreground text-sm font-medium">
                  Ask Chatty for one change at a time.
                </p>
                <p className="text-sm">
                  Try movement, jumps, treasure, scenes, or generated art.
                </p>
              </div>
            </div>
          )}
        </div>

        {showSuggestedPrompts ? (
          <section aria-label="Example Chatty prompts" className="space-y-2">
            <p className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
              Examples
            </p>
            <div className="flex flex-wrap gap-2">
              {suggestedPrompts.map((suggestedPrompt) => (
                <Button
                  key={suggestedPrompt}
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isDisabled}
                  className="h-auto min-h-8 rounded-full px-3 py-1.5 text-left whitespace-normal"
                  onClick={() => {
                    clearFeedback();
                    setPrompt(suggestedPrompt);
                  }}
                >
                  <Sparkles data-icon="inline-start" />
                  {suggestedPrompt}
                </Button>
              ))}
            </div>
          </section>
        ) : null}

        <form className="mt-auto space-y-3" onSubmit={handleSubmit}>
          <div className="space-y-2">
            <Label htmlFor="pixi-chatty-message">Message Chatty</Label>
            <Textarea
              id="pixi-chatty-message"
              value={prompt}
              disabled={isDisabled}
              onChange={(event) => setPrompt(event.target.value)}
              placeholder="Ask Chatty to change the game"
              className="min-h-24 resize-none"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button type="submit" disabled={isDisabled}>
              <Send data-icon="inline-start" />
              {isPending ? "Sending" : "Send"}
            </Button>
            {error ? (
              <p role="alert" className="text-destructive text-sm font-medium">
                {error}
              </p>
            ) : null}
            {validationFeedback ? (
              <div
                role="alert"
                className="border-destructive/30 bg-destructive/5 text-destructive max-w-full rounded-lg border px-3 py-2 text-sm"
              >
                <p className="font-semibold">{validationFeedback.title}</p>
                <p className="mt-1">{validationFeedback.message}</p>
                <ul className="mt-2 list-disc space-y-1 pl-4">
                  {validationFeedback.suggestions.map((suggestion) => (
                    <li key={suggestion}>{suggestion}</li>
                  ))}
                </ul>
                {validationFeedback.repair?.type === "missing-key-for-goal" ? (
                  <button
                    type="button"
                    disabled={isDisabled}
                    onClick={handleRepairKeyDoorQuest}
                    className={buttonVariants({
                      size: "sm",
                      variant: "outline",
                      className: "mt-3",
                    })}
                  >
                    <Wrench data-icon="inline-start" />
                    {validationFeedback.repair.label}
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        </form>
      </div>
      {imagePreview && dialogPortalElement
        ? createPortal(
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4">
              <div
                ref={imageDialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby="pixi-chatty-image-preview-title"
                tabIndex={-1}
                onKeyDown={handleImagePreviewKeyDown}
                className="border-border/70 bg-background flex max-h-[calc(100vh-2rem)] w-full max-w-md flex-col gap-4 overflow-auto rounded-lg border p-4 shadow-xl"
              >
                <div className="flex items-start gap-3">
                  <div className="bg-primary/10 text-primary flex size-9 shrink-0 items-center justify-center rounded-lg">
                    <ImageIcon className="size-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <h3
                      id="pixi-chatty-image-preview-title"
                      className="font-heading text-lg font-semibold tracking-normal"
                    >
                      Generated image preview
                    </h3>
                    <p className="text-muted-foreground min-w-0 text-sm [overflow-wrap:anywhere] break-words">
                      {imagePreview.revisedPrompt ?? imagePreview.prompt}
                    </p>
                  </div>
                </div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imagePreview.imageUrl}
                  alt="Generated image preview"
                  className="bg-muted h-56 w-full rounded-lg object-contain"
                />
                {error ? (
                  <p
                    role="alert"
                    className="border-destructive/30 bg-destructive/5 text-destructive rounded-lg border px-3 py-2 text-sm font-medium"
                  >
                    {error}
                  </p>
                ) : null}
                <div className="flex flex-wrap justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isPending}
                    onClick={handleRetryImagePreview}
                  >
                    <RefreshCcw data-icon="inline-start" />
                    {isPending ? "Drawing" : "Try again"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isPending}
                    onClick={handleRejectImagePreview}
                  >
                    <X data-icon="inline-start" />
                    Cancel
                  </Button>
                  <Button
                    ref={useImageButtonRef}
                    type="button"
                    disabled={isPending}
                    onClick={handleAcceptImagePreview}
                  >
                    <Check data-icon="inline-start" />
                    {isPending ? "Saving" : "Use this"}
                  </Button>
                </div>
              </div>
            </div>,
            dialogPortalElement,
          )
        : null}
    </section>
  );
}

const BACKGROUND_OR_BACKDROP_PATTERN = /\b(background|backdrop)\b/;

const hasDirectBackgroundQualifier = (normalizedPrompt: string): boolean =>
  /\b(transparent|plain|no)[\s-]+(?:background|backdrop)\b/.test(
    normalizedPrompt,
  ) || /\bwithout\s+(?:a\s+)?(?:background|backdrop)\b/.test(normalizedPrompt);

const hasPrepositionalBackgroundQualifier = (
  normalizedPrompt: string,
): boolean =>
  /\b(?:with|on|against)\s+(?:a\s+)?(?:transparent|plain|no)[\s-]+(?:background|backdrop)\b/.test(
    normalizedPrompt,
  ) || /\bwithout\s+(?:a\s+)?(?:background|backdrop)\b/.test(normalizedPrompt);

const hasBackgroundQualifier = (normalizedPrompt: string): boolean =>
  hasDirectBackgroundQualifier(normalizedPrompt) ||
  hasPrepositionalBackgroundQualifier(normalizedPrompt);

const isImagePrompt = (prompt: string): boolean => {
  const normalizedPrompt = prompt.toLowerCase();
  return (
    /\b(draw|image|picture|sprite|prop|asset)\b/.test(normalizedPrompt) ||
    (/\b(generate|make|create)\b/.test(normalizedPrompt) &&
      hasBackgroundQualifier(normalizedPrompt))
  );
};

const shouldGenerateImagePreview = (
  document: GameDocument,
  prompt: string,
  assetKind: ImagePreviewAssetKind,
): boolean =>
  isImagePrompt(prompt) ||
  assetKind === "background" ||
  (isArcadeDocument(document) &&
    isArcadeObjectImageAssetKind(assetKind) &&
    hasArcadeVisualTransformationIntent(prompt));

const isArcadeObjectImageAssetKind = (
  assetKind: ImagePreviewAssetKind,
): boolean =>
  assetKind === "arcade-player-object" ||
  assetKind === "collectible" ||
  assetKind === "hazard";

type ArcadeVisualTransformationIntent = {
  source: string;
  destination: string;
};

const hasArcadeVisualTransformationIntent = (prompt: string): boolean =>
  arcadeVisualTransformationIntentFromPrompt(prompt) !== null;

const arcadeVisualTransformationAssetKindForPrompt = (
  document: GameDocument,
  prompt: string,
): ImagePreviewAssetKind | null => {
  const transformation = arcadeVisualTransformationIntentFromPrompt(prompt);
  if (!transformation) {
    return null;
  }

  if (isArcadeBackgroundTransformationSource(transformation.source)) {
    return "background";
  }

  return arcadeAssetKindForTransformationSource(
    document,
    transformation.source,
  );
};

const arcadeVisualTransformationIntentFromPrompt = (
  prompt: string,
): ArcadeVisualTransformationIntent | null => {
  const normalizedPrompt = prompt.toLowerCase();
  const patterns = [
    /\b(?:make|turn)\s+(?:the\s+)?([a-z0-9][a-z0-9 -]*?)\s+(?:be|become|into)\s+(?:an?\s+|the\s+)?([a-z0-9][a-z0-9 -]*?)(?:[.!?]|$)/,
    /\bchange\s+(?:the\s+)?([a-z0-9][a-z0-9 -]*?)\s+(?:to|into)\s+(?:an?\s+|the\s+)?([a-z0-9][a-z0-9 -]*?)(?:[.!?]|$)/,
  ];

  for (const pattern of patterns) {
    const match = pattern.exec(normalizedPrompt);
    const source = match?.[1]?.trim();
    const destination = match?.[2]?.trim();
    if (
      source &&
      destination &&
      isArcadeVisualReplacementDestination(destination)
    ) {
      return { source, destination };
    }
  }

  return null;
};

const ARCADE_GAMEPLAY_DESTINATION_WORDS = new Set([
  "apiece",
  "avoid",
  "avoiding",
  "beat",
  "beating",
  "bigger",
  "bit",
  "catch",
  "catching",
  "collect",
  "collecting",
  "common",
  "commonly",
  "danger",
  "dangerous",
  "deadly",
  "decrease",
  "dodge",
  "dodging",
  "eight",
  "easier",
  "easy",
  "each",
  "eleven",
  "extra",
  "fast",
  "faster",
  "five",
  "fewer",
  "four",
  "frequent",
  "frequently",
  "get",
  "getting",
  "grab",
  "grabbing",
  "hard",
  "harder",
  "hit",
  "hitting",
  "increase",
  "larger",
  "less",
  "life",
  "little",
  "lives",
  "more",
  "much",
  "normal",
  "nine",
  "often",
  "one",
  "please",
  "point",
  "points",
  "quite",
  "rate",
  "rare",
  "rarely",
  "rarer",
  "really",
  "safe",
  "safely",
  "safer",
  "score",
  "second",
  "seconds",
  "seven",
  "six",
  "slow",
  "slower",
  "smaller",
  "slightly",
  "shoot",
  "shooting",
  "spawn",
  "spawns",
  "spawning",
  "speed",
  "speeds",
  "super",
  "survive",
  "surviving",
  "ten",
  "three",
  "timer",
  "tinier",
  "to",
  "too",
  "twelve",
  "two",
  "very",
  "way",
  "worth",
  "zero",
]);

const isArcadeGameplayDestinationWord = (word: string): boolean =>
  ARCADE_GAMEPLAY_DESTINATION_WORDS.has(word) || /^\d+$/.test(word);

const isArcadeVisualReplacementDestination = (destination: string): boolean => {
  const words = destination.match(/[a-z0-9]+/g) ?? [];
  return (
    words.length > 0 &&
    !words.every(isArcadeGameplayDestinationWord)
  );
};

const imageAssetKindForPrompt = (
  document: GameDocument,
  prompt: string,
): ImagePreviewAssetKind => {
  if (!isArcadeDocument(document)) {
    return "pixi-prop";
  }

  const normalizedPrompt = prompt.toLowerCase();
  const transformation = arcadeVisualTransformationIntentFromPrompt(
    normalizedPrompt,
  );
  const transformationAssetKind = transformation
    ? arcadeVisualTransformationAssetKindForPrompt(document, normalizedPrompt)
    : null;
  if (transformationAssetKind) {
    return transformationAssetKind;
  }
  if (transformation) {
    return "pixi-prop";
  }

  const hasHazardIntent = hasArcadeHazardIntent(normalizedPrompt);
  const hasCollectibleIntent = hasArcadeCollectibleIntent(normalizedPrompt);
  const hasPlayerIntent = hasArcadePlayerIntent(normalizedPrompt);
  const hasGenericAssetIntent = /\b(prop|asset|sprite)\b/.test(
    normalizedPrompt,
  );
  const hasRoleOrAssetIntent =
    hasHazardIntent ||
    hasCollectibleIntent ||
    hasPlayerIntent ||
    hasGenericAssetIntent;
  const hasDirectQualifier = hasDirectBackgroundQualifier(normalizedPrompt);
  const hasPrepositionalQualifier =
    hasPrepositionalBackgroundQualifier(normalizedPrompt);
  const hasObjectImageBackgroundQualifier =
    (hasRoleOrAssetIntent && hasDirectQualifier) ||
    (isImagePrompt(prompt) &&
      (hasDirectQualifier || hasPrepositionalQualifier));
  if (
    BACKGROUND_OR_BACKDROP_PATTERN.test(normalizedPrompt) &&
    !hasObjectImageBackgroundQualifier
  ) {
    return "background";
  }
  if (hasHazardIntent) {
    return "hazard";
  }
  if (hasCollectibleIntent) {
    return "collectible";
  }
  if (hasPlayerIntent) {
    return "arcade-player-object";
  }

  return "pixi-prop";
};

const arcadeAssetKindForText = (text: string): ImagePreviewAssetKind | null => {
  if (hasArcadeHazardIntent(text)) {
    return "hazard";
  }
  if (hasArcadeCollectibleIntent(text)) {
    return "collectible";
  }
  if (hasArcadePlayerIntent(text)) {
    return "arcade-player-object";
  }

  return null;
};

const arcadeAssetKindForTransformationSource = (
  document: GameDocument,
  source: string,
): ImagePreviewAssetKind | null => {
  const normalizedSource = normalizeArcadeIntentText(source);
  if (!normalizedSource) {
    return null;
  }

  const namedTarget = document.scenes
    .flatMap((scene) => scene.entities)
    .find((entity) =>
      arcadeSourceMatchesEntityName(normalizedSource, entity.name),
    );
  if (namedTarget) {
    if (namedTarget.kind === "player") {
      return "arcade-player-object";
    }
    if (namedTarget.components.arcadeObject?.role === "catch") {
      return "collectible";
    }
    if (namedTarget.components.arcadeObject?.role === "avoid") {
      return "hazard";
    }
  }

  return arcadeAssetKindForText(normalizedSource);
};

const arcadeSourceMatchesEntityName = (
  normalizedSource: string,
  entityName: string,
): boolean => {
  const normalizedName = normalizeArcadeIntentText(entityName);
  return (
    normalizedName === normalizedSource ||
    normalizedName.includes(normalizedSource) ||
    normalizedSource.includes(normalizedName)
  );
};

const normalizeArcadeIntentText = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const isArcadeBackgroundTransformationSource = (source: string): boolean =>
  BACKGROUND_OR_BACKDROP_PATTERN.test(source);

const hasArcadeHazardIntent = (text: string): boolean =>
  /\b(hazards?|avoid|rocks?|asteroids?|meteors?|obstacles?|bad things?|enemies?)\b/.test(
    text,
  );

const hasArcadeCollectibleIntent = (text: string): boolean =>
  /\b(collectibles?|pickups?|gems?|crystals?|stars?|coins?|tacos?|cupcakes?|catch objects?|good things?)\b/.test(
    text,
  );

const hasArcadePlayerIntent = (text: string): boolean =>
  /\b(players?|characters?|heroes|hero|avatars?|rockets?|ships?|baskets?|catchers?|runners?)\b/.test(
    text,
  );

const suggestedPromptsForDocument = (document: GameDocument): string[] =>
  isArcadeDocument(document)
    ? arcadeSuggestedPromptsForDocument(document)
    : DEFAULT_SUGGESTED_PROMPTS;

const isArcadeDocument = (document: GameDocument): boolean =>
  document.systems.some(
    (system) => system.id === "arcade-loop" && system.enabled,
  );

const arcadeCatchObjectName = (document: GameDocument): string | null =>
  document.scenes
    .flatMap((scene) => scene.entities)
    .find((entity) => entity.components.arcadeObject?.role === "catch")?.name ??
  null;

const arcadeAvoidObjectName = (document: GameDocument): string | null =>
  document.scenes
    .flatMap((scene) => scene.entities)
    .find((entity) => entity.components.arcadeObject?.role === "avoid")?.name ??
  null;

const hasArcadeSpawner = (document: GameDocument): boolean =>
  document.scenes.some((scene) =>
    scene.entities.some((entity) => entity.components.spawner),
  );

const arcadeSuggestedPromptsForDocument = (document: GameDocument): string[] => {
  const catchObjectName = arcadeCatchObjectName(document);
  const avoidObjectName = arcadeAvoidObjectName(document);
  const hasSpawner = hasArcadeSpawner(document);

  return ARCADE_SUGGESTED_PROMPT_TEMPLATE.flatMap((suggestedPrompt) => {
    if (
      suggestedPrompt.requirements?.includes("catchObject") &&
      !catchObjectName
    ) {
      return [];
    }
    if (
      suggestedPrompt.requirements?.includes("avoidObject") &&
      !avoidObjectName
    ) {
      return [];
    }
    if (suggestedPrompt.requirements?.includes("spawner") && !hasSpawner) {
      return [];
    }

    return [
      suggestedPrompt.text
        .replace("{catchObject}", catchObjectName ?? "")
        .replace("{avoidObject}", avoidObjectName ?? ""),
    ];
  });
};

const FOCUSABLE_DIALOG_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

const getFocusableDialogElements = (
  dialog: HTMLDivElement | null,
): HTMLElement[] => {
  if (!dialog) {
    return [];
  }

  return Array.from(
    dialog.querySelectorAll<HTMLElement>(FOCUSABLE_DIALOG_SELECTOR),
  ).filter(
    (element) =>
      !element.hasAttribute("disabled") &&
      element.getAttribute("aria-hidden") !== "true",
  );
};
