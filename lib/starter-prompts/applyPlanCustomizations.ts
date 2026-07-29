import { filterChattyPrompt } from "@/lib/chatty/promptFilter";
import { normalizeGameDocument } from "@/lib/game-engine/document";
import type {
  AssetVisualComponent,
  GameDocument,
  GameEntity,
} from "@/lib/game-engine/types";

import type {
  StarterPlanCustomizations,
  StarterPlanEntityLabelSlot,
  StarterPlanPaletteThemeId,
} from "./types";

const MAX_ENTITY_LABEL_LENGTH = 40;

const PALETTE_THEMES: Record<
  Exclude<StarterPlanPaletteThemeId, "default">,
  { themeId: string; backgroundColor: string; accentTint: string }
> = {
  candy: {
    themeId: "candy",
    backgroundColor: "#fff0f6",
    accentTint: "#ff8cc6",
  },
  forest: {
    themeId: "forest",
    backgroundColor: "#dff7df",
    accentTint: "#69a96f",
  },
  "laundry-castle": {
    themeId: "laundry-castle",
    backgroundColor: "#efe7ff",
    accentTint: "#8b6ad9",
  },
  ocean: {
    themeId: "ocean",
    backgroundColor: "#dff7ff",
    accentTint: "#4aa3c7",
  },
  space: {
    themeId: "space",
    backgroundColor: "#15172e",
    accentTint: "#8fa7ff",
  },
};

export function applyPlanCustomizations(
  document: GameDocument,
  customizations: StarterPlanCustomizations,
): GameDocument {
  const source = normalizeGameDocument(document);
  if (!source.ok) {
    return document;
  }

  const next = structuredClone(source.document);

  applyPalette(next, customizations.paletteThemeId);
  for (const [slot, label] of Object.entries(
    customizations.entityLabels ?? {},
  )) {
    const safeLabel = readSafeLabel(label);
    if (safeLabel) {
      applyLabel(next, slot as StarterPlanEntityLabelSlot, safeLabel);
    }
  }

  const normalized = normalizeGameDocument(next);
  return normalized.ok ? normalized.document : source.document;
}

function applyPalette(
  document: GameDocument,
  paletteThemeId: StarterPlanPaletteThemeId | undefined,
): void {
  if (!paletteThemeId || paletteThemeId === "default") {
    return;
  }

  const palette = PALETTE_THEMES[paletteThemeId];
  for (const scene of document.scenes) {
    scene.themeId = palette.themeId;
    scene.world = {
      ...scene.world,
      backgroundColor: palette.backgroundColor,
    };

    for (const entity of scene.entities) {
      const visual = entity.components.visual;
      if (isAssetVisual(visual)) {
        entity.components.visual = {
          ...visual,
          tint: visual.tint ?? palette.accentTint,
        };
      }
    }
  }
}

function applyLabel(
  document: GameDocument,
  slot: StarterPlanEntityLabelSlot,
  label: string,
): void {
  switch (slot) {
    case "scene":
      for (const scene of document.scenes) {
        scene.name = label;
      }
      break;
    case "avatar":
    case "player":
      renameEntities(document, (entity) => entity.kind === "player", label);
      break;
    case "helper":
      renameEntities(
        document,
        (entity) =>
          entity.kind === "npc" ||
          entity.id.includes("helper") ||
          entity.id.includes("guide"),
        label,
      );
      break;
    case "questItem":
      renameQuestItems(document, label);
      break;
    case "goal":
      renameEntities(document, (entity) => entity.kind === "goal", label);
      break;
    case "catchObject":
      renameEntities(
        document,
        (entity) => entity.components.arcadeObject?.role === "catch",
        label,
      );
      break;
    case "avoidObject":
      renameEntities(
        document,
        (entity) => entity.components.arcadeObject?.role === "avoid",
        label,
      );
      break;
    case "hazard":
      renameEntities(document, (entity) => entity.kind === "hazard", label);
      break;
    case "collectible":
      renameEntities(
        document,
        (entity) =>
          entity.kind === "collectible" && !entity.id.includes("quest-item"),
        label,
      );
      break;
    case "projectile":
      renameEntities(
        document,
        (entity) => entity.components.projectileMotion !== undefined,
        label,
      );
      break;
    case "decoration":
      renameEntities(document, (entity) => entity.kind === "decoration", label);
      break;
  }
}

function renameQuestItems(document: GameDocument, label: string): void {
  for (const item of document.inventory.items) {
    item.name = label;
  }

  renameEntities(
    document,
    (entity) =>
      entity.id.includes("quest-item") ||
      entity.id.includes("key-pickup") ||
      entity.kind === "item",
    label,
  );
}

function renameEntities(
  document: GameDocument,
  predicate: (entity: GameEntity) => boolean,
  label: string,
): void {
  for (const scene of document.scenes) {
    for (const entity of scene.entities) {
      if (!predicate(entity)) {
        continue;
      }

      entity.name = label;
      if (entity.components.interaction?.action === "collectItem") {
        entity.components.interaction = {
          ...entity.components.interaction,
          prompt: `Pick up ${label}`,
        };
      }
    }
  }
}

function readSafeLabel(label: unknown): string | null {
  if (typeof label !== "string" || label.length > MAX_ENTITY_LABEL_LENGTH) {
    return null;
  }

  const normalized = label.trim().replace(/\s+/g, " ");
  if (
    normalized.length < 1 ||
    normalized.length > MAX_ENTITY_LABEL_LENGTH ||
    !filterChattyPrompt(normalized).allowed
  ) {
    return null;
  }

  return normalized;
}

function isAssetVisual(
  visual: GameEntity["components"]["visual"],
): visual is AssetVisualComponent {
  return visual?.mode === "asset";
}
