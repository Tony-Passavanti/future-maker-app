"use client";

import { Plus, Sparkles, X } from "lucide-react";
import { useActionState, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import { createV1ProjectFromStarter } from "./actions";
import type { CreateStarterProjectState } from "./starterActionState";
import { STARTER_PROMPT_MAX_LENGTH } from "./starterPromptLimits";

const initialStarterProjectState: CreateStarterProjectState = {
  status: "idle",
  message: null,
  classification: null,
  plan: null,
  submissionId: 0,
};

export function NewGameStarterModal() {
  const [isOpen, setIsOpen] = useState(false);
  const [dialogKey, setDialogKey] = useState(0);

  function openDialog() {
    setDialogKey((key) => key + 1);
    setIsOpen(true);
  }

  return (
    <>
      <Button type="button" onClick={openDialog}>
        <Plus data-icon="inline-start" />
        New Game
      </Button>
      {isOpen ? (
        <StarterDialog key={dialogKey} onClose={() => setIsOpen(false)} />
      ) : null}
    </>
  );
}

function StarterDialog({ onClose }: { onClose: () => void }) {
  const [starterPrompt, setStarterPrompt] = useState("");
  const [dismissedPlanSubmissionId, setDismissedPlanSubmissionId] = useState<
    number | null
  >(null);
  const [state, formAction, isPending] = useActionState(
    createV1ProjectFromStarter,
    initialStarterProjectState,
  );
  const activePlan =
    state.status === "plan_ready" &&
    state.plan !== null &&
    state.submissionId !== dismissedPlanSubmissionId
      ? state.plan
      : null;

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !isPending) {
        onClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isPending, onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="bg-background/80 absolute inset-0 backdrop-blur-sm" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-game-starter-title"
        aria-describedby="new-game-starter-description"
        className="border-border bg-card relative flex max-h-[min(760px,calc(100vh-2rem))] w-full max-w-xl flex-col overflow-hidden rounded-lg border shadow-xl"
      >
        <div className="border-border flex items-start justify-between gap-4 border-b p-4 sm:p-5">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2">
              <span className="bg-primary/10 text-primary flex size-8 items-center justify-center rounded-lg">
                <Sparkles className="size-4" aria-hidden="true" />
              </span>
              <h2
                id="new-game-starter-title"
                className="font-heading text-xl font-semibold tracking-normal"
              >
                Start a new game
              </h2>
            </div>
            <p id="new-game-starter-description" className="sr-only">
              Enter a starter idea and review the plan before creating a game.
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onClose}
            disabled={isPending}
            aria-label="Close starter modal"
          >
            <X className="size-4" aria-hidden="true" />
          </Button>
        </div>

        <form
          action={formAction}
          className="flex flex-col overflow-y-auto p-4 sm:p-5"
        >
          <div className="flex flex-col gap-4">
            {activePlan ? (
              <PlanCard
                key={activePlan.token}
                isPending={isPending}
                onChangeIdea={() =>
                  setDismissedPlanSubmissionId(state.submissionId)
                }
                plan={activePlan}
              />
            ) : (
              <div className="flex flex-col gap-2">
                <Label htmlFor="starter-prompt">Starter idea</Label>
                <Textarea
                  id="starter-prompt"
                  name="starterPrompt"
                  value={starterPrompt}
                  onChange={(event) => setStarterPrompt(event.target.value)}
                  disabled={isPending}
                  required
                  maxLength={STARTER_PROMPT_MAX_LENGTH}
                  rows={4}
                  className="min-h-28"
                  placeholder="a fairy adventure where i save a lost teddy"
                />
              </div>
            )}

            {state.message ? (
              <p
                aria-live="polite"
                className="text-destructive text-sm font-medium"
              >
                {state.message}
              </p>
            ) : null}

            {!activePlan && state.classification ? (
              <ClassificationResult classification={state.classification} />
            ) : null}
          </div>

          <input
            type="hidden"
            name="starterAction"
            value={activePlan ? "confirm" : "classify"}
          />
          {activePlan ? (
            <input
              type="hidden"
              name="starterPlanToken"
              value={activePlan.token}
            />
          ) : null}

          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {activePlan
                ? isPending
                  ? "Making"
                  : "Make it!"
                : isPending
                  ? "Thinking"
                  : "See plan"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

function PlanCard({
  isPending,
  onChangeIdea,
  plan,
}: {
  isPending: boolean;
  onChangeIdea: () => void;
  plan: NonNullable<CreateStarterProjectState["plan"]>;
}) {
  const [gameName, setGameName] = useState(plan.recommendedGameName);

  return (
    <section
      aria-live="polite"
      className="border-border bg-muted/30 rounded-lg border p-4"
    >
      <div className="flex flex-col gap-3">
        <div className="space-y-1">
          <h3 className="font-heading text-base font-semibold tracking-normal">
            Here&apos;s the plan
          </h3>
          {plan.origin === "ai" ? (
            <p className="text-muted-foreground text-xs font-medium tracking-normal uppercase">
              AI interpretation
            </p>
          ) : null}
          <p className="text-muted-foreground text-sm">
            {plan.childFacingSummary}
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="starter-game-name">Game name</Label>
          <Input
            id="starter-game-name"
            name="gameName"
            value={gameName}
            onChange={(event) => setGameName(event.target.value)}
            disabled={isPending}
            required
            maxLength={60}
          />
        </div>

        <Button
          type="button"
          variant="outline"
          onClick={onChangeIdea}
          disabled={isPending}
          className="self-start"
        >
          Change my idea
        </Button>
      </div>
    </section>
  );
}

function ClassificationResult({
  classification,
}: {
  classification: NonNullable<CreateStarterProjectState["classification"]>;
}) {
  const rows = [
    ["Support level", classification.supportLevel],
    ["Category", classification.primaryCategory],
    ["Safety", classification.safetyDisposition],
    ["Template", classification.templateId],
  ] as const;

  return (
    <section
      aria-live="polite"
      className="border-border bg-muted/30 rounded-lg border p-3"
    >
      <h3 className="font-heading text-sm font-semibold tracking-normal">
        Classification
      </h3>
      <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
        {rows.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-muted-foreground text-xs">{label}</dt>
            <dd className="mt-1 font-mono text-xs break-words">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-muted-foreground mt-3 text-sm">
        {classification.childFacingSummary}
      </p>
      {classification.capabilityIds.length > 0 ? (
        <p className="text-muted-foreground mt-3 text-xs">
          <span className="text-foreground font-medium">Capabilities: </span>
          <span className="font-mono break-words">
            {classification.capabilityIds.join(", ")}
          </span>
        </p>
      ) : null}
    </section>
  );
}
