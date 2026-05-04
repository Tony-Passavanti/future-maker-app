"use client";

import type { GameDocument, GameEntity } from "@/lib/game-engine/types";

import { GameCanvas } from "./GameCanvas";

type GameEditorProps = {
  initialDocument: GameDocument;
};

export function GameEditor({ initialDocument }: GameEditorProps) {
  const startScene = initialDocument.scenes.find(
    (scene) => scene.id === initialDocument.startSceneId,
  );
  const player = startScene?.entities.find(
    (entity) => entity.kind === "player",
  );
  const collectibles =
    startScene?.entities.filter((entity) => entity.kind === "collectible") ??
    [];
  const interactables =
    startScene?.entities.filter((entity) => entity.components.interaction) ??
    [];

  return (
    <section
      aria-label="V1 game editor"
      className="grid min-h-[640px] gap-4 lg:grid-cols-[minmax(0,1fr)_360px]"
    >
      <div className="flex min-w-0 flex-col gap-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
              V1 Engine
            </p>
            <h1 className="font-heading text-2xl font-semibold tracking-normal">
              {initialDocument.title}
            </h1>
          </div>
          <div className="text-muted-foreground flex gap-3 text-sm">
            <span>{startScene?.entities.length ?? 0} objects</span>
            <span>{collectibles.length} crystals</span>
            <span>{interactables.length} interactions</span>
          </div>
        </div>

        <GameCanvas document={initialDocument} />
      </div>

      <aside
        aria-label="Game properties"
        className="border-border/70 bg-background flex flex-col gap-5 rounded-lg border p-4"
      >
        <div>
          <h2 className="font-heading text-lg font-semibold tracking-normal">
            Properties
          </h2>
          <p className="text-muted-foreground text-sm">
            Starter room settings and character details.
          </p>
        </div>

        <ReadOnlyField label="Scene name" value={startScene?.name ?? ""} />
        <ReadOnlyField
          label="World background"
          value={startScene?.world.backgroundColor ?? ""}
        />
        <ReadOnlyField label="Player" value={player?.name ?? ""} />
        <ReadOnlyField
          label="Player speed"
          value={getPlayerSpeed(player).toString()}
          type="number"
        />

        <div className="border-border/70 rounded-lg border p-3">
          <h3 className="font-heading text-sm font-semibold">Scene contents</h3>
          <ul className="text-muted-foreground mt-2 space-y-1 text-sm">
            <li>{collectibles.length} collectibles</li>
            <li>{interactables.length} interactable objects</li>
            <li>
              {startScene?.entities.filter((entity) => entity.kind === "solid")
                .length ?? 0}{" "}
              solid bounds
            </li>
          </ul>
        </div>
      </aside>
    </section>
  );
}

const ReadOnlyField = ({
  label,
  value,
  type = "text",
}: {
  label: string;
  value: string;
  type?: "text" | "number";
}) => (
  <label className="flex flex-col gap-2 text-sm font-medium">
    {label}
    <input
      aria-label={label}
      readOnly
      type={type}
      value={value}
      className="border-input bg-muted/40 h-10 rounded-md border px-3 text-sm"
    />
  </label>
);

const getPlayerSpeed = (player: GameEntity | undefined): number =>
  player?.components.playerControl?.speed ?? 0;
