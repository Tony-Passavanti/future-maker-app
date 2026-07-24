import { describe, expect, it } from "vitest";

import {
  ARCADE_BACKGROUND_ENTITY_ID,
  upsertArcadeBackgroundEntity,
} from "./arcadeVisualTargets";
import type { GameScene } from "./types";

const sceneWithStarterBackground = (): GameScene => ({
  id: "arcade-field",
  name: "Arcade Field",
  themeId: "starter",
  world: {
    size: { width: 640, height: 480 },
    backgroundColor: "#000000",
  },
  entities: [
    {
      id: "arcade-background",
      name: "Starter Background",
      kind: "decoration",
      components: {},
    },
    {
      id: "player",
      name: "Player",
      kind: "player",
      components: {},
    },
  ],
  spawns: [],
  exits: [],
});

describe("upsertArcadeBackgroundEntity", () => {
  it("replaces starter and repeated generated backgrounds with one current entity", () => {
    const first = upsertArcadeBackgroundEntity(
      sceneWithStarterBackground(),
      "warehouse-sky",
      "Sky Background",
    );
    const second = upsertArcadeBackgroundEntity(
      first,
      "warehouse-rooftop",
      "Rooftop Background",
    );

    expect(second.entities.map((entity) => entity.id)).toEqual([
      ARCADE_BACKGROUND_ENTITY_ID,
      "player",
    ]);
    expect(
      second.entities.find(
        (entity) => entity.id === ARCADE_BACKGROUND_ENTITY_ID,
      ),
    ).toMatchObject({
      name: "Rooftop Background",
      components: {
        visual: {
          assetId: "warehouse-rooftop",
        },
      },
    });
  });
});
