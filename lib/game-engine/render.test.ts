import { existsSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { createDefaultGameDocument } from "./defaultDocument";
import { createRenderFrame } from "./render";
import { createRuntimeState } from "./runtime";

describe("V1 game render frame", () => {
  it("sorts primitives by layer and scene order", () => {
    const document = createDefaultGameDocument();
    const runtime = createRuntimeState(document);

    const frame = createRenderFrame(document, runtime);

    expect(frame.backgroundColor).toBe("#dff7ff");
    expect(frame.items[0]).toEqual(
      expect.objectContaining({
        id: "garden-bed",
        type: "primitive",
        layer: 0,
      }),
    );
    expect(frame.items.at(-1)).toEqual(
      expect.objectContaining({
        id: "guide-npc",
        layer: 10,
      }),
    );
  });

  it("preserves valid asset render items", () => {
    const document = createDefaultGameDocument();
    document.assets.push({
      id: "hero-sprite",
      kind: "image",
      src: "/game-engine-samples/hero.png",
      animations: [
        { name: "idle", frames: ["hero.png"], frameDurationMs: 120 },
      ],
    });
    document.scenes[0].entities[0].components.visual = {
      mode: "asset",
      assetId: "hero-sprite",
      animation: "idle",
      opacity: 0.75,
    };

    const frame = createRenderFrame(document, createRuntimeState(document));

    expect(frame.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "player",
          type: "asset",
          assetId: "hero-sprite",
          src: "/game-engine-samples/hero.png",
          animation: "idle",
          opacity: 0.75,
        }),
      ]),
    );
    expect(
      existsSync(join(process.cwd(), "public/game-engine-samples/hero.png")),
    ).toBe(true);
  });
});
