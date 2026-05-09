// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";

import { createDefaultGameDocument } from "./defaultDocument";
import { GameRenderer } from "./GameRenderer";

const pixiMocks = vi.hoisted(() => ({
  createdGraphics: [] as Array<{ destroy: ReturnType<typeof vi.fn> }>,
}));

vi.mock("pixi.js", () => {
  class MockApplication {
    canvas = document.createElement("canvas");
    renderer = {
      resize: vi.fn(),
      background: { color: "" },
    };
    stage = {
      addChild: vi.fn(),
    };
    init = vi.fn(async () => {});
    destroy = vi.fn();
  }

  class MockContainer {
    children: unknown[] = [];

    addChild(child: unknown) {
      this.children.push(child);
    }

    removeChildren() {
      return this.children.splice(0);
    }
  }

  class MockGraphics {
    alpha = 1;
    destroy = vi.fn();

    rect() {
      return this;
    }

    circle() {
      return this;
    }

    fill() {
      return this;
    }

    constructor() {
      pixiMocks.createdGraphics.push(this);
    }
  }

  class MockSprite {
    x = 0;
    y = 0;
    width = 0;
    height = 0;
    alpha = 1;
    tint = "";
    destroy = vi.fn();
  }

  return {
    Application: MockApplication,
    Assets: { load: vi.fn() },
    Container: MockContainer,
    Graphics: MockGraphics,
    Sprite: MockSprite,
    Texture: { WHITE: {} },
  };
});

describe("GameRenderer", () => {
  it("destroys display objects removed before a later render", async () => {
    const document = createDefaultGameDocument();
    const player = document.scenes[0].entities.find(
      (entity) => entity.id === "player",
    );
    if (!player) {
      throw new Error("Expected default document to include a player.");
    }
    player.components.visual = {
      mode: "primitive",
      shape: "rectangle",
      color: "#2563eb",
      opacity: 1,
    };

    const renderer = new GameRenderer({
      host: window.document.createElement("div"),
      document,
    });

    await renderer.mount(document);
    const firstRenderObjects = [...pixiMocks.createdGraphics];

    await renderer.render(document);

    expect(firstRenderObjects.length).toBeGreaterThan(0);
    expect(
      firstRenderObjects.every((displayObject) => {
        return displayObject.destroy.mock.calls.length === 1;
      }),
    ).toBe(true);

    renderer.destroy();
  });

  it("steps the runtime before rendering the next frame", async () => {
    const document = createDefaultGameDocument();
    const player = document.scenes[0].entities.find(
      (entity) => entity.id === "player",
    );
    if (!player) {
      throw new Error("Expected default document to include a player.");
    }
    player.components.visual = {
      mode: "primitive",
      shape: "rectangle",
      color: "#2563eb",
      opacity: 1,
    };

    const renderer = new GameRenderer({
      host: window.document.createElement("div"),
      document,
    });

    await renderer.mount(document);
    const beforeStepRenderObjects = [...pixiMocks.createdGraphics];

    const runtime = await renderer.step(document, {
      deltaMs: 100,
      input: {
        moveX: 1,
        moveY: 0,
        interact: false,
      },
    });

    expect(runtime.entitiesById.player.position.x).toBeGreaterThan(
      player.components.transform?.position.x ?? 0,
    );
    expect(
      beforeStepRenderObjects.every((displayObject) => {
        return displayObject.destroy.mock.calls.length === 1;
      }),
    ).toBe(true);

    renderer.destroy();
  });
});
