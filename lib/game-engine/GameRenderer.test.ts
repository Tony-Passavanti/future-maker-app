// @vitest-environment jsdom
import { Assets, type Texture } from "pixi.js";
import { describe, expect, it, vi } from "vitest";

import { buildStarterPromptCreationOutcome } from "@/lib/starter-prompts/starterGeneration";

import { createDefaultGameDocument } from "./defaultDocument";
import { GameRenderer } from "./GameRenderer";
import { createRenderFrame } from "./render";
import { createRuntimeState } from "./runtime";
import type { GameDocument } from "./types";

const pixiMocks = vi.hoisted(() => ({
  createdGraphics: [] as Array<{
    destroy: ReturnType<typeof vi.fn>;
    rects: Array<{ x: number; y: number; width: number; height: number }>;
  }>,
  createdSprites: [] as Array<{
    destroy: ReturnType<typeof vi.fn>;
    x: number;
    y: number;
    width: number;
    height: number;
    alpha: number;
    tint: number | string | undefined;
  }>,
  createdContainers: [] as Array<{
    x: number;
    y: number;
    children: unknown[];
  }>,
  createdTexts: [] as Array<{
    destroy: ReturnType<typeof vi.fn>;
    text: string;
    x: number;
    y: number;
    alpha: number;
    style: Record<string, unknown>;
    anchor: unknown;
  }>,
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
    x = 0;
    y = 0;
    children: unknown[] = [];

    constructor() {
      pixiMocks.createdContainers.push(this);
    }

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
    rects: Array<{ x: number; y: number; width: number; height: number }> = [];

    rect(x: number, y: number, width: number, height: number) {
      this.rects.push({ x, y, width, height });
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
    tint: number | string | undefined;
    destroy = vi.fn();

    constructor() {
      pixiMocks.createdSprites.push(this);
    }
  }

  class MockText {
    text = "";
    x = 0;
    y = 0;
    alpha = 1;
    style: Record<string, unknown> = {};
    anchor: unknown;
    destroy = vi.fn();

    constructor(options: {
      text?: string;
      style?: Record<string, unknown>;
      anchor?: unknown;
    }) {
      this.text = options.text ?? "";
      this.style = options.style ?? {};
      this.anchor = options.anchor;
      pixiMocks.createdTexts.push(this);
    }
  }

  return {
    Application: MockApplication,
    Assets: { load: vi.fn() },
    Container: MockContainer,
    Graphics: MockGraphics,
    Sprite: MockSprite,
    Text: MockText,
    Texture: { WHITE: {} },
  };
});

describe("GameRenderer", () => {
  it("does not publish runtime state after destruction during async render", async () => {
    let resolveTexture: (texture: Texture) => void = () => {};
    const texturePromise = new Promise<Texture>((resolve) => {
      resolveTexture = resolve;
    });
    vi.mocked(Assets.load).mockReturnValueOnce(texturePromise as never);
    const document = createDefaultGameDocument();
    document.scenes = document.scenes.map((scene) => ({
      ...scene,
      terrain: undefined,
      entities: scene.entities.filter((entity) => entity.id === "player"),
    }));
    const host = window.document.createElement("div");
    const onRuntimeUpdate = vi.fn();
    const renderer = new GameRenderer({
      host,
      document,
      onRuntimeUpdate,
    });

    const mountPromise = renderer.mount(document);
    await vi.waitFor(() => {
      expect(Assets.load).toHaveBeenCalled();
    });

    renderer.destroy();
    resolveTexture({} as Texture);
    await mountPromise;

    expect(host.dataset.activePrompt).toBeUndefined();
    expect(onRuntimeUpdate).not.toHaveBeenCalled();
  });

  it("destroys display objects removed before a later render", async () => {
    pixiMocks.createdSprites.length = 0;
    const document = createDefaultGameDocument();
    document.scenes = document.scenes.map((scene) => ({
      ...scene,
      terrain: undefined,
      entities: scene.entities.filter((entity) => entity.id === "player"),
    }));

    const renderer = new GameRenderer({
      host: window.document.createElement("div"),
      document,
    });

    await renderer.mount(document);
    const firstRenderObjects = [...pixiMocks.createdSprites];
    const documentWithoutPlayer = {
      ...document,
      scenes: document.scenes.map((scene) => ({
        ...scene,
        entities: [],
      })),
    };

    await renderer.render(documentWithoutPlayer);

    expect(firstRenderObjects.length).toBeGreaterThan(0);
    expect(
      firstRenderObjects.every((displayObject) => {
        return displayObject.destroy.mock.calls.length === 1;
      }),
    ).toBe(true);

    renderer.destroy();
  });

  it("draws primitive game-world render items", async () => {
    pixiMocks.createdGraphics.length = 0;
    const document = createDefaultGameDocument();
    document.scenes = document.scenes.map((scene) => ({
      ...scene,
      terrain: undefined,
      entities: scene.entities
        .filter((entity) => entity.id === "player")
        .map((entity) => ({
          ...entity,
          components: {
            ...entity.components,
            visual: {
              mode: "primitive" as const,
              shape: "rectangle" as const,
              color: "#2563eb",
              opacity: 1,
            },
          },
        })),
    }));
    const renderer = new GameRenderer({
      host: window.document.createElement("div"),
      document,
    });

    await renderer.mount(document);

    expect(pixiMocks.createdGraphics).toHaveLength(1);

    renderer.destroy();
  });

  it("does not bind keyboard input when mounted as a preview", async () => {
    const frames: FrameRequestCallback[] = [];
    const originalRequestAnimationFrame = window.requestAnimationFrame;
    const originalCancelAnimationFrame = window.cancelAnimationFrame;
    window.requestAnimationFrame = (callback: FrameRequestCallback) => {
      frames.push(callback);
      return frames.length;
    };
    window.cancelAnimationFrame = () => {};

    try {
      const document = createDefaultGameDocument();
      const renderer = new GameRenderer({
        host: window.document.createElement("div"),
        document,
        interactive: false,
      });

      await renderer.mount(document);

      window.dispatchEvent(new KeyboardEvent("keydown", { code: "Space" }));

      expect(frames).toHaveLength(0);

      renderer.destroy();
    } finally {
      window.requestAnimationFrame = originalRequestAnimationFrame;
      window.cancelAnimationFrame = originalCancelAnimationFrame;
    }
  });

  it("runs falling arcade motion without held input", async () => {
    const frames: FrameRequestCallback[] = [];
    const originalRequestAnimationFrame = window.requestAnimationFrame;
    const originalCancelAnimationFrame = window.cancelAnimationFrame;
    window.requestAnimationFrame = (callback: FrameRequestCallback) => {
      frames.push(callback);
      return frames.length;
    };
    window.cancelAnimationFrame = () => {};

    try {
      pixiMocks.createdGraphics.length = 0;
      const document = createDefaultGameDocument();
      document.systems.push({
        id: "arcade-loop",
        enabled: true,
        mode: "catch-avoid",
        score: { start: 0, min: 0, max: 9999 },
        lives: { start: 3, min: 0, max: 3 },
        retry: { enabled: true },
      });
      document.scenes = document.scenes.map((scene) => ({
        ...scene,
        terrain: undefined,
        entities: [
          ...scene.entities.filter((entity) => entity.id === "player"),
          {
            id: "falling-star",
            name: "Falling Star",
            kind: "collectible" as const,
            components: {
              transform: {
                position: { x: 128, y: 128 },
                size: { width: 28, height: 28 },
                layer: 8,
              },
              visual: {
                mode: "primitive" as const,
                shape: "circle" as const,
                color: "#facc15",
                opacity: 1,
              },
              collider: {
                shape: "rectangle" as const,
                offset: { x: 0, y: 0 },
                isTrigger: true,
              },
              collectible: {
                value: 10,
              },
              arcadeObject: {
                role: "catch" as const,
                scoreDelta: 10,
                lifeDelta: 0,
                resetOnContact: true,
              },
              fallingMotion: {
                speedY: 120,
                resetY: 0,
                bottomY: 640,
                laneX: 128,
              },
            },
          },
        ],
      }));
      const renderer = new GameRenderer({
        host: window.document.createElement("div"),
        document,
      });

      await renderer.mount(document);
      const graphicsAfterMount = pixiMocks.createdGraphics.length;

      expect(frames).toHaveLength(1);

      frames.shift()?.(100);

      await vi.waitFor(() => {
        expect(frames).toHaveLength(1);
      });
      expect(pixiMocks.createdGraphics.length).toBeGreaterThan(
        graphicsAfterMount,
      );

      renderer.destroy();
    } finally {
      window.requestAnimationFrame = originalRequestAnimationFrame;
      window.cancelAnimationFrame = originalCancelAnimationFrame;
    }
  });

  it("keeps ticking a winning catch effect until its bounded duration ends", async () => {
    const frames: FrameRequestCallback[] = [];
    const originalRequestAnimationFrame = window.requestAnimationFrame;
    const originalCancelAnimationFrame = window.cancelAnimationFrame;
    window.requestAnimationFrame = (callback: FrameRequestCallback) => {
      frames.push(callback);
      return frames.length;
    };
    window.cancelAnimationFrame = () => {};

    try {
      const document = createWinningCatchEffectRendererDocument();
      const arcadeSystem = document.systems.find(
        (system) => system.id === "arcade-loop",
      );
      const catchEffectAssetId =
        arcadeSystem?.id === "arcade-loop"
          ? arcadeSystem.presentation?.catchEffectAssetId
          : undefined;
      const catchEffectSrc = document.assets.find(
        (asset) => asset.id === catchEffectAssetId,
      )?.src;
      expect(catchEffectSrc).toBeTruthy();
      const host = window.document.createElement("div");
      const renderer = new GameRenderer({ host, document });

      await renderer.mount(document);
      expect(frames).toHaveLength(0);

      window.dispatchEvent(
        new KeyboardEvent("keydown", { code: "ArrowRight" }),
      );
      window.dispatchEvent(new KeyboardEvent("keyup", { code: "ArrowRight" }));
      expect(frames).toHaveLength(1);

      frames.shift()?.(100);
      await vi.waitFor(() => {
        expect(host.dataset.arcadeStatus).toBe("completed");
        expect(frames).toHaveLength(1);
      });
      expect(Assets.load).toHaveBeenCalledWith(catchEffectSrc);

      for (const timestampMs of [200, 300]) {
        frames.shift()?.(timestampMs);
        await vi.waitFor(() => {
          expect(frames).toHaveLength(1);
        });
      }

      frames.shift()?.(400);
      await vi.waitFor(() => {
        expect(frames).toHaveLength(0);
      });
      expect(host.dataset.arcadeStatus).toBe("completed");

      renderer.destroy();
    } finally {
      window.requestAnimationFrame = originalRequestAnimationFrame;
      window.cancelAnimationFrame = originalCancelAnimationFrame;
    }
  });

  it("keeps ticking a catch effect after a later avoid contact reaches game-over", async () => {
    const frames: FrameRequestCallback[] = [];
    const originalRequestAnimationFrame = window.requestAnimationFrame;
    const originalCancelAnimationFrame = window.cancelAnimationFrame;
    window.requestAnimationFrame = (callback: FrameRequestCallback) => {
      frames.push(callback);
      return frames.length;
    };
    window.cancelAnimationFrame = () => {};

    try {
      const document = createCatchThenGameOverRendererDocument();
      const host = window.document.createElement("div");
      const renderer = new GameRenderer({ host, document });

      await renderer.mount(document);
      expect(frames).toHaveLength(0);

      window.dispatchEvent(
        new KeyboardEvent("keydown", { code: "ArrowRight" }),
      );
      window.dispatchEvent(new KeyboardEvent("keyup", { code: "ArrowRight" }));
      frames.shift()?.(100);
      await vi.waitFor(() => {
        expect(host.dataset.arcadeStatus).toBe("playing");
        expect(host.dataset.arcadeScore).toBe("10");
        expect(frames).toHaveLength(1);
      });

      window.dispatchEvent(
        new KeyboardEvent("keydown", { code: "ArrowRight" }),
      );
      frames.shift()?.(200);
      await vi.waitFor(() => {
        expect(host.dataset.arcadeStatus).toBe("game-over");
        expect(host.dataset.arcadeLives).toBe("0");
        expect(frames).toHaveLength(1);
      });
      window.dispatchEvent(new KeyboardEvent("keyup", { code: "ArrowRight" }));

      for (const timestampMs of [300, 400]) {
        frames.shift()?.(timestampMs);
        await vi.waitFor(() => {
          expect(host.dataset.arcadeStatus).toBe("game-over");
          expect(frames).toHaveLength(1);
        });
      }

      frames.shift()?.(484);
      await vi.waitFor(() => {
        expect(host.dataset.arcadeStatus).toBe("game-over");
        expect(frames).toHaveLength(0);
      });

      renderer.destroy();
    } finally {
      window.requestAnimationFrame = originalRequestAnimationFrame;
      window.cancelAnimationFrame = originalCancelAnimationFrame;
    }
  });

  it("runs inactive arcade spawners without held input", async () => {
    const frames: FrameRequestCallback[] = [];
    const originalRequestAnimationFrame = window.requestAnimationFrame;
    const originalCancelAnimationFrame = window.cancelAnimationFrame;
    window.requestAnimationFrame = (callback: FrameRequestCallback) => {
      frames.push(callback);
      return frames.length;
    };
    window.cancelAnimationFrame = () => {};

    try {
      const document = createDefaultGameDocument();
      document.systems.push({
        id: "arcade-loop",
        enabled: true,
        mode: "catch-avoid",
        score: { start: 0, min: 0, max: 9999 },
        lives: { start: 3, min: 0, max: 3 },
        retry: { enabled: true },
      });
      document.scenes = document.scenes.map((scene) => ({
        ...scene,
        terrain: undefined,
        entities: [
          ...scene.entities.filter((entity) => entity.id === "player"),
          {
            id: "falling-star",
            name: "Falling Star",
            kind: "collectible" as const,
            components: {
              transform: {
                position: { x: 128, y: 128 },
                size: { width: 28, height: 28 },
                layer: 8,
              },
              visual: {
                mode: "primitive" as const,
                shape: "circle" as const,
                color: "#facc15",
                opacity: 1,
              },
              collider: {
                shape: "rectangle" as const,
                offset: { x: 0, y: 0 },
                isTrigger: true,
              },
              collectible: {
                value: 10,
              },
              arcadeObject: {
                role: "catch" as const,
                scoreDelta: 10,
                lifeDelta: 0,
                resetOnContact: false,
              },
              fallingMotion: {
                speedY: 120,
                resetY: 0,
                bottomY: 640,
                laneX: 128,
              },
              spawner: {
                seed: "falling-star-seed",
                intervalMs: 1000,
                maxActive: 1,
                lanes: [128],
                objectRole: "catch" as const,
              },
            },
          },
        ],
      }));
      const renderer = new GameRenderer({
        host: window.document.createElement("div"),
        document,
      });

      await renderer.mount(document);

      expect(frames).toHaveLength(1);

      frames.shift()?.(100);

      await vi.waitFor(() => {
        expect(frames).toHaveLength(1);
      });

      renderer.destroy();
    } finally {
      window.requestAnimationFrame = originalRequestAnimationFrame;
      window.cancelAnimationFrame = originalCancelAnimationFrame;
    }
  });

  it("keeps ticking idle maze-dot patrol hazards", async () => {
    const frames: FrameRequestCallback[] = [];
    const originalRequestAnimationFrame = window.requestAnimationFrame;
    const originalCancelAnimationFrame = window.cancelAnimationFrame;
    window.requestAnimationFrame = (callback: FrameRequestCallback) => {
      frames.push(callback);
      return frames.length;
    };
    window.cancelAnimationFrame = () => {};

    try {
      const document = createDefaultGameDocument();
      document.systems.push({
        id: "arcade-loop",
        enabled: true,
        mode: "maze-dot",
        score: { start: 0, min: 0, max: 9999 },
        lives: { start: 3, min: 0, max: 3 },
        retry: { enabled: true },
      });
      document.scenes = document.scenes.map((scene) => ({
        ...scene,
        terrain: undefined,
        entities: [
          ...scene.entities.filter((entity) => entity.id === "player"),
          {
            id: "patrol-hazard",
            name: "Patrol Bubble",
            kind: "hazard" as const,
            components: {
              transform: {
                position: { x: 128, y: 128 },
                size: { width: 32, height: 32 },
                layer: 8,
              },
              visual: {
                mode: "primitive" as const,
                shape: "circle" as const,
                color: "#f97316",
                opacity: 1,
              },
              collider: {
                shape: "rectangle" as const,
                offset: { x: 0, y: 0 },
                isTrigger: true,
              },
              hazard: {
                effect: "lose-life" as const,
              },
              arcadeObject: {
                role: "avoid" as const,
                scoreDelta: 0,
                lifeDelta: -1,
                resetOnContact: false,
              },
              patrolMotion: {
                axis: "horizontal" as const,
                speed: 80,
                min: 128,
                max: 192,
              },
            },
          },
        ],
      }));
      const renderer = new GameRenderer({
        host: window.document.createElement("div"),
        document,
      });

      await renderer.mount(document);

      expect(frames).toHaveLength(1);

      frames.shift()?.(100);

      await vi.waitFor(() => {
        expect(frames).toHaveLength(1);
      });

      renderer.destroy();
    } finally {
      window.requestAnimationFrame = originalRequestAnimationFrame;
      window.cancelAnimationFrame = originalCancelAnimationFrame;
    }
  });

  it("publishes reset arcade state when retrying from the visible control", async () => {
    const frames: FrameRequestCallback[] = [];
    const originalRequestAnimationFrame = window.requestAnimationFrame;
    const originalCancelAnimationFrame = window.cancelAnimationFrame;
    window.requestAnimationFrame = (callback: FrameRequestCallback) => {
      frames.push(callback);
      return frames.length;
    };
    window.cancelAnimationFrame = () => {};

    try {
      const document = createDefaultGameDocument();
      document.systems.push({
        id: "arcade-loop",
        enabled: true,
        mode: "catch-avoid",
        score: { start: 0, min: 0, max: 9999 },
        lives: { start: 3, min: 0, max: 3 },
        retry: { enabled: true },
      });
      document.scenes = document.scenes.map((scene) => ({
        ...scene,
        terrain: undefined,
        entities: [
          ...scene.entities.filter((entity) => entity.id === "player"),
          {
            id: "retry-test-rock",
            name: "Retry Test Rock",
            kind: "hazard" as const,
            components: {
              transform: {
                position: { x: 96, y: 1056 },
                size: { width: 42, height: 42 },
                layer: 8,
              },
              visual: {
                mode: "primitive" as const,
                shape: "rectangle" as const,
                color: "#64748b",
                opacity: 1,
              },
              collider: {
                shape: "rectangle" as const,
                offset: { x: 0, y: 0 },
                isTrigger: true,
              },
              hazard: {
                effect: "lose-life" as const,
              },
              arcadeObject: {
                role: "avoid" as const,
                scoreDelta: 0,
                lifeDelta: -3,
                resetOnContact: false,
              },
            },
          },
        ],
      }));
      const onRuntimeUpdate = vi.fn();
      const renderer = new GameRenderer({
        host: window.document.createElement("div"),
        document,
        onRuntimeUpdate,
      });

      await renderer.mount(document);
      window.dispatchEvent(
        new KeyboardEvent("keydown", { code: "ArrowRight" }),
      );
      frames.shift()?.(100);
      await vi.waitFor(() => {
        expect(onRuntimeUpdate).toHaveBeenLastCalledWith(
          expect.objectContaining({
            arcadeLives: 0,
            arcadeScore: 0,
            arcadeStatus: "game-over",
          }),
        );
      });

      await renderer.retryArcadeRun();

      expect(onRuntimeUpdate).toHaveBeenLastCalledWith(
        expect.objectContaining({
          arcadeLives: 3,
          arcadeScore: 0,
          arcadeStatus: "ready",
        }),
      );

      renderer.destroy();
    } finally {
      window.requestAnimationFrame = originalRequestAnimationFrame;
      window.cancelAnimationFrame = originalCancelAnimationFrame;
    }
  });

  it("offsets the Pixi scene by the active camera viewport", async () => {
    pixiMocks.createdContainers.length = 0;
    const document = createDefaultGameDocument();
    document.scenes = document.scenes.map((scene) => ({
      ...scene,
      spawns: scene.spawns.map((spawn, index) =>
        index === 0 ? { ...spawn, position: { x: 939, y: 619 } } : spawn,
      ),
      terrain: undefined,
      entities: scene.entities.filter((entity) => entity.id === "player"),
    }));
    const host = window.document.createElement("div");
    const renderer = new GameRenderer({
      host,
      document,
    });
    const sceneContainer = pixiMocks.createdContainers.at(-1);

    await renderer.mount(document);

    expect(sceneContainer).toEqual(
      expect.objectContaining({
        x: -480,
        y: -320,
      }),
    );
    expect(host.dataset.cameraX).toBe("480");
    expect(host.dataset.cameraY).toBe("320");

    renderer.destroy();
  });

  it("publishes a fixed full-world camera for arcade documents", async () => {
    pixiMocks.createdContainers.length = 0;
    const document = createSoftShooterRendererDocument();
    const host = window.document.createElement("div");
    const renderer = new GameRenderer({
      host,
      document,
    });
    const sceneContainer = pixiMocks.createdContainers.at(-1);

    await renderer.mount(document);

    expect(Math.abs(sceneContainer?.x ?? Number.NaN)).toBe(0);
    expect(Math.abs(sceneContainer?.y ?? Number.NaN)).toBe(0);
    expect(host.dataset.cameraX).toBe("0");
    expect(host.dataset.cameraY).toBe("0");
    expect(host.dataset.viewportWidth).toBe("384");
    expect(host.dataset.viewportHeight).toBe("384");

    renderer.destroy();
  });

  it("steps and renders a jump frame when Space is pressed", async () => {
    const frames: FrameRequestCallback[] = [];
    const originalRequestAnimationFrame = window.requestAnimationFrame;
    const originalCancelAnimationFrame = window.cancelAnimationFrame;
    window.requestAnimationFrame = (callback: FrameRequestCallback) => {
      frames.push(callback);
      return frames.length;
    };
    window.cancelAnimationFrame = () => {};

    try {
      const document = createDefaultGameDocument();
      document.scenes = document.scenes.map((scene) => ({
        ...scene,
        terrain: undefined,
        entities: scene.entities
          .filter((entity) => entity.id === "player")
          .map((entity) => ({
            ...entity,
            components: {
              ...entity.components,
              playerControl: {
                ...entity.components.playerControl!,
                jumpVisualHeight: 96,
              },
            },
          })),
      }));
      const host = window.document.createElement("div");
      const renderer = new GameRenderer({
        host,
        document,
      });

      await renderer.mount(document);
      pixiMocks.createdSprites.length = 0;

      window.dispatchEvent(new KeyboardEvent("keydown", { code: "Space" }));
      frames.shift()?.(100);
      await Promise.resolve();
      await Promise.resolve();

      expect(pixiMocks.createdSprites.at(-1)?.y).toBeLessThan(1056);

      renderer.destroy();
    } finally {
      window.requestAnimationFrame = originalRequestAnimationFrame;
      window.cancelAnimationFrame = originalCancelAnimationFrame;
    }
  });

  it("does not jump a non-shooter document when F is pressed", async () => {
    const frames: FrameRequestCallback[] = [];
    const originalRequestAnimationFrame = window.requestAnimationFrame;
    const originalCancelAnimationFrame = window.cancelAnimationFrame;
    window.requestAnimationFrame = (callback: FrameRequestCallback) => {
      frames.push(callback);
      return frames.length;
    };
    window.cancelAnimationFrame = () => {};

    try {
      const document = createDefaultGameDocument();
      document.scenes = document.scenes.map((scene) => ({
        ...scene,
        terrain: undefined,
        entities: scene.entities
          .filter((entity) => entity.id === "player")
          .map((entity) => ({
            ...entity,
            components: {
              ...entity.components,
              visual: {
                mode: "primitive" as const,
                shape: "rectangle" as const,
                color: "#2563eb",
                opacity: 1,
              },
              playerControl: {
                ...entity.components.playerControl!,
                jumpVisualHeight: 96,
              },
            },
          })),
      }));
      const host = window.document.createElement("div");
      const renderer = new GameRenderer({
        host,
        document,
      });

      await renderer.mount(document);
      pixiMocks.createdGraphics.length = 0;

      window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyF" }));
      frames.shift()?.(100);
      await Promise.resolve();
      await Promise.resolve();

      expect(
        pixiMocks.createdGraphics.some((graphic) =>
          graphic.rects.some(
            (rect) =>
              rect.width === 42 && rect.height === 42 && rect.y < 1056,
          ),
        ),
      ).toBe(false);

      renderer.destroy();
    } finally {
      window.requestAnimationFrame = originalRequestAnimationFrame;
      window.cancelAnimationFrame = originalCancelAnimationFrame;
    }
  });

  it("fires a soft-shooter projectile on Space without jumping the player", async () => {
    const frames: FrameRequestCallback[] = [];
    const originalRequestAnimationFrame = window.requestAnimationFrame;
    const originalCancelAnimationFrame = window.cancelAnimationFrame;
    window.requestAnimationFrame = (callback: FrameRequestCallback) => {
      frames.push(callback);
      return frames.length;
    };
    window.cancelAnimationFrame = () => {};

    try {
      const document = createSoftShooterRendererDocument();
      const host = window.document.createElement("div");
      const renderer = new GameRenderer({
        host,
        document,
      });

      await renderer.mount(document);
      pixiMocks.createdGraphics.length = 0;

      window.dispatchEvent(new KeyboardEvent("keydown", { code: "Space" }));
      frames.shift()?.(100);
      await Promise.resolve();
      await Promise.resolve();

      expect(
        pixiMocks.createdGraphics.some((graphic) =>
          graphic.rects.some(
            (rect) =>
              rect.width === 12 &&
              rect.height === 20 &&
              rect.x === 190 &&
              rect.y < 304,
          ),
        ),
      ).toBe(true);
      expect(
        pixiMocks.createdGraphics.some((graphic) =>
          graphic.rects.some(
            (rect) => rect.width === 32 && rect.height === 32 && rect.y < 320,
          ),
        ),
      ).toBe(false);

      renderer.destroy();
    } finally {
      window.requestAnimationFrame = originalRequestAnimationFrame;
      window.cancelAnimationFrame = originalCancelAnimationFrame;
    }
  });

  it("lets the animation frame own movement timing", async () => {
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
    pixiMocks.createdGraphics.length = 0;

    window.dispatchEvent(new KeyboardEvent("keydown", { code: "ArrowRight" }));
    await Promise.resolve();
    await Promise.resolve();

    expect(pixiMocks.createdGraphics).toHaveLength(0);

    renderer.destroy();
  });

  it("reuses terrain sprites across runtime ticks", async () => {
    const frames: FrameRequestCallback[] = [];
    const originalRequestAnimationFrame = window.requestAnimationFrame;
    const originalCancelAnimationFrame = window.cancelAnimationFrame;
    window.requestAnimationFrame = (callback: FrameRequestCallback) => {
      frames.push(callback);
      return frames.length;
    };
    window.cancelAnimationFrame = () => {};

    try {
      pixiMocks.createdSprites.length = 0;
      const document = createDefaultGameDocument();
      const host = window.document.createElement("div");
      const renderer = new GameRenderer({
        host,
        document,
      });

      await renderer.mount(document);
      const spritesAfterMount = pixiMocks.createdSprites.length;
      const terrainSpriteCount = createRenderFrame(
        document,
        createRuntimeState(document),
      ).items.filter((item) => item.id.startsWith("terrain:")).length;
      const terrainSpritesAfterMount = pixiMocks.createdSprites.slice(
        0,
        terrainSpriteCount,
      );
      expect(spritesAfterMount).toBeGreaterThanOrEqual(terrainSpriteCount);

      window.dispatchEvent(
        new KeyboardEvent("keydown", { code: "ArrowRight" }),
      );
      frames.shift()?.(100);
      await Promise.resolve();
      await Promise.resolve();

      expect(
        terrainSpritesAfterMount.every(
          (sprite) => sprite.destroy.mock.calls.length === 0,
        ),
      ).toBe(true);

      renderer.destroy();
    } finally {
      window.requestAnimationFrame = originalRequestAnimationFrame;
      window.cancelAnimationFrame = originalCancelAnimationFrame;
    }
  });

  it("renders the active prompt with the message panel asset", async () => {
    const frames: FrameRequestCallback[] = [];
    const originalRequestAnimationFrame = window.requestAnimationFrame;
    const originalCancelAnimationFrame = window.cancelAnimationFrame;
    window.requestAnimationFrame = (callback: FrameRequestCallback) => {
      frames.push(callback);
      return frames.length;
    };
    window.cancelAnimationFrame = () => {};

    try {
      pixiMocks.createdTexts.length = 0;
      const document = createDefaultGameDocument();
      document.scenes = document.scenes.map((scene) => ({
        ...scene,
        terrain: undefined,
        entities: scene.entities
          .filter(
            (entity) => entity.id === "player" || entity.id === "signpost-01",
          )
          .map((entity) =>
            entity.id === "signpost-01"
              ? {
                  ...entity,
                  components: {
                    ...entity.components,
                    transform: {
                      ...entity.components.transform!,
                      position: { x: 96, y: 1056 },
                    },
                  },
                }
              : entity,
          ),
      }));
      const renderer = new GameRenderer({
        host: window.document.createElement("div"),
        document,
      });

      await renderer.mount(document);
      vi.mocked(Assets.load).mockClear();

      window.dispatchEvent(
        new KeyboardEvent("keydown", { code: "ArrowRight" }),
      );
      frames.shift()?.(100);
      await Promise.resolve();
      await Promise.resolve();

      await vi.waitFor(() => {
        expect(Assets.load).toHaveBeenCalledWith(
          "/game-engine-assets/ui/messages/message-panel-01.png",
        );
      });
      expect(pixiMocks.createdTexts).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            text: "Read Sign",
            style: expect.objectContaining({
              align: "center",
              fill: "#f8fafc",
            }),
            anchor: { x: 0.5, y: 0.5 },
          }),
        ]),
      );

      renderer.destroy();
    } finally {
      window.requestAnimationFrame = originalRequestAnimationFrame;
      window.cancelAnimationFrame = originalCancelAnimationFrame;
    }
  });

  it("does not capture keyboard input from editor controls", async () => {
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
    const input = window.document.createElement("input");
    window.document.body.append(input);

    await renderer.mount(document);
    pixiMocks.createdGraphics.length = 0;

    input.dispatchEvent(
      new KeyboardEvent("keydown", { code: "Space", bubbles: true }),
    );
    await Promise.resolve();
    await Promise.resolve();

    expect(pixiMocks.createdGraphics).toHaveLength(0);

    input.remove();
    renderer.destroy();
  });

  it("does not step on repeated movement keydown events", async () => {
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
    pixiMocks.createdGraphics.length = 0;

    const event = new KeyboardEvent("keydown", {
      code: "ArrowRight",
      repeat: true,
      cancelable: true,
    });
    window.dispatchEvent(event);
    await Promise.resolve();
    await Promise.resolve();

    expect(event.defaultPrevented).toBe(true);
    expect(pixiMocks.createdGraphics).toHaveLength(0);

    renderer.destroy();
  });

  it("keeps moving on an axis when an opposite held key is released", async () => {
    const frames: FrameRequestCallback[] = [];
    const originalRequestAnimationFrame = window.requestAnimationFrame;
    const originalCancelAnimationFrame = window.cancelAnimationFrame;
    window.requestAnimationFrame = (callback: FrameRequestCallback) => {
      frames.push(callback);
      return frames.length;
    };
    window.cancelAnimationFrame = () => {};

    try {
      const document = createDefaultGameDocument();
      document.scenes = document.scenes.map((scene) => ({
        ...scene,
        terrain: undefined,
        entities: scene.entities.filter((entity) => entity.id === "player"),
      }));
      const host = window.document.createElement("div");
      const renderer = new GameRenderer({
        host,
        document,
      });

      await renderer.mount(document);
      window.dispatchEvent(
        new KeyboardEvent("keydown", { code: "ArrowRight" }),
      );
      window.dispatchEvent(new KeyboardEvent("keydown", { code: "ArrowLeft" }));
      window.dispatchEvent(new KeyboardEvent("keyup", { code: "ArrowLeft" }));

      frames.shift()?.(100);
      await Promise.resolve();
      await Promise.resolve();

      await vi.waitFor(() => {
        expect(Number(host.dataset.playerX)).toBeGreaterThan(96);
      });

      renderer.destroy();
    } finally {
      window.requestAnimationFrame = originalRequestAnimationFrame;
      window.cancelAnimationFrame = originalCancelAnimationFrame;
    }
  });

  it("clears held movement keys when keyup bubbles from an editor control", async () => {
    const frames: FrameRequestCallback[] = [];
    const originalRequestAnimationFrame = window.requestAnimationFrame;
    const originalCancelAnimationFrame = window.cancelAnimationFrame;
    window.requestAnimationFrame = (callback: FrameRequestCallback) => {
      frames.push(callback);
      return frames.length;
    };
    window.cancelAnimationFrame = () => {};

    try {
      const document = createDefaultGameDocument();
      document.scenes = document.scenes.map((scene) => ({
        ...scene,
        terrain: undefined,
        entities: scene.entities
          .filter((entity) => entity.id === "player")
          .map((entity) => ({
            ...entity,
            components: {
              ...entity.components,
              visual: {
                mode: "primitive" as const,
                shape: "rectangle" as const,
                color: "#2563eb",
                opacity: 1,
              },
            },
          })),
      }));
      const input = window.document.createElement("input");
      const host = window.document.createElement("div");
      const renderer = new GameRenderer({
        host,
        document,
      });
      window.document.body.append(input);

      await renderer.mount(document);
      window.dispatchEvent(
        new KeyboardEvent("keydown", { code: "ArrowRight" }),
      );
      input.dispatchEvent(
        new KeyboardEvent("keyup", { code: "ArrowRight", bubbles: true }),
      );
      pixiMocks.createdGraphics.length = 0;

      frames.shift()?.(100);
      await Promise.resolve();
      await Promise.resolve();

      expect(host.dataset.playerX).toBe("96");

      input.remove();
      renderer.destroy();
    } finally {
      window.requestAnimationFrame = originalRequestAnimationFrame;
      window.cancelAnimationFrame = originalCancelAnimationFrame;
    }
  });

  it("clears held movement keys when the window loses focus", async () => {
    const frames: FrameRequestCallback[] = [];
    const originalRequestAnimationFrame = window.requestAnimationFrame;
    const originalCancelAnimationFrame = window.cancelAnimationFrame;
    window.requestAnimationFrame = (callback: FrameRequestCallback) => {
      frames.push(callback);
      return frames.length;
    };
    window.cancelAnimationFrame = () => {};

    try {
      const document = createDefaultGameDocument();
      document.scenes = document.scenes.map((scene) => ({
        ...scene,
        terrain: undefined,
        entities: scene.entities
          .filter((entity) => entity.id === "player")
          .map((entity) => ({
            ...entity,
            components: {
              ...entity.components,
              visual: {
                mode: "primitive" as const,
                shape: "rectangle" as const,
                color: "#2563eb",
                opacity: 1,
              },
            },
          })),
      }));
      const host = window.document.createElement("div");
      const renderer = new GameRenderer({
        host,
        document,
      });

      await renderer.mount(document);
      window.dispatchEvent(
        new KeyboardEvent("keydown", { code: "ArrowRight" }),
      );
      window.dispatchEvent(new Event("blur"));
      pixiMocks.createdGraphics.length = 0;

      frames.shift()?.(100);
      await Promise.resolve();
      await Promise.resolve();

      expect(host.dataset.playerX).toBe("96");

      renderer.destroy();
    } finally {
      window.requestAnimationFrame = originalRequestAnimationFrame;
      window.cancelAnimationFrame = originalCancelAnimationFrame;
    }
  });
});

const createWinningCatchEffectRendererDocument = (): GameDocument => {
  const outcome = buildStarterPromptCreationOutcome({
    gameName: "Star Catcher",
    prompt: "catch cloud pearls and avoid lightning seeds",
    ageBand: "8-10",
  });
  if (outcome.kind !== "create") {
    throw new Error("Expected catch/avoid starter.");
  }
  const document = structuredClone(outcome.document);
  const arcadeSystem = document.systems.find(
    (system) => system.id === "arcade-loop",
  );
  const scene = document.scenes[0];
  const player = scene.entities.find((entity) => entity.kind === "player");
  const catchEntity = scene.entities.find(
    (entity) => entity.components.arcadeObject?.role === "catch",
  );
  if (arcadeSystem?.id !== "arcade-loop" || !player || !catchEntity) {
    throw new Error("Expected playable catch/avoid starter.");
  }
  arcadeSystem.score.winScore = 10;
  const components = { ...catchEntity.components };
  delete components.fallingMotion;
  delete components.spawner;
  scene.terrain = undefined;
  scene.entities = [
    player,
    {
      ...catchEntity,
      components: {
        ...components,
        transform: {
          ...catchEntity.components.transform!,
          position: { ...scene.spawns[0].position },
        },
      },
    },
  ];
  return document;
};

const createCatchThenGameOverRendererDocument = (): GameDocument => {
  const document = createWinningCatchEffectRendererDocument();
  const arcadeSystem = document.systems.find(
    (system) => system.id === "arcade-loop",
  );
  const scene = document.scenes[0];
  const player = scene.entities.find((entity) => entity.kind === "player");
  const playerTransform = player?.components.transform;
  if (arcadeSystem?.id !== "arcade-loop" || !playerTransform) {
    throw new Error("Expected playable arcade document.");
  }
  arcadeSystem.score.winScore = 9999;
  arcadeSystem.lives = { start: 1, min: 0, max: 1 };
  scene.entities.push({
    id: "game-over-rock",
    name: "Game Over Rock",
    kind: "hazard",
    components: {
      transform: {
        position: {
          x:
            playerTransform.position.x + playerTransform.size.width + 1,
          y: playerTransform.position.y,
        },
        size: { width: 28, height: 28 },
        layer: 8,
      },
      visual: {
        mode: "primitive",
        shape: "rectangle",
        color: "#64748b",
        opacity: 1,
      },
      collider: {
        shape: "rectangle",
        offset: { x: 0, y: 0 },
        isTrigger: true,
      },
      hazard: { effect: "lose-life" },
      arcadeObject: {
        role: "avoid",
        scoreDelta: 0,
        lifeDelta: -1,
        resetOnContact: false,
      },
    },
  });
  return document;
};

const createSoftShooterRendererDocument = (): GameDocument => ({
  schemaVersion: "game-document-v1",
  engine: "pixi-top-down-v1",
  engineVersion: "1.0.0",
  id: "soft-shooter-renderer-test",
  title: "Bubble Patrol",
  startSceneId: "soft-shooter-field",
  metadata: {
    createdBy: "system",
    template: "pixi-soft-shooter-arcade",
    documentVersion: 1,
  },
  assets: [],
  inventory: { items: [] },
  systems: [
    { id: "top-down-movement", enabled: true },
    {
      id: "arcade-loop",
      enabled: true,
      mode: "soft-shooter",
      score: { start: 0, min: 0, max: 9999, winScore: 10 },
      lives: { start: 3, min: 0, max: 3 },
      retry: { enabled: true },
    },
  ],
  scenes: [
    {
      id: "soft-shooter-field",
      name: "Bubble Patrol",
      themeId: "arcade-space",
      world: {
        size: { width: 384, height: 384 },
        backgroundColor: "#172554",
      },
      spawns: [
        {
          id: "player-start",
          position: { x: 176, y: 320 },
          facing: "up",
        },
      ],
      exits: [],
      entities: [
        {
          id: "player",
          name: "Spaceship",
          kind: "player",
          components: {
            transform: {
              position: { x: 176, y: 320 },
              size: { width: 32, height: 32 },
              layer: 10,
            },
            visual: {
              mode: "primitive",
              shape: "rectangle",
              color: "#38bdf8",
              opacity: 1,
            },
            collider: {
              shape: "rectangle",
              offset: { x: 0, y: 0 },
              isTrigger: false,
            },
            playerControl: { speed: 220, jumpVisualHeight: 96 },
          },
        },
        {
          id: "sparkle-shot",
          name: "Sparkle Shot",
          kind: "decoration",
          components: {
            transform: {
              position: { x: 0, y: -64 },
              size: { width: 12, height: 20 },
              layer: 9,
            },
            visual: {
              mode: "primitive",
              shape: "rectangle",
              color: "#fef08a",
              opacity: 1,
            },
            collider: {
              shape: "rectangle",
              offset: { x: 0, y: 0 },
              isTrigger: true,
            },
            projectileMotion: {
              speedY: -340,
              cooldownMs: 350,
              spawnOffset: { x: 14, y: -20 },
              maxActive: 1,
              targetRole: "avoid",
            },
          },
        },
      ],
    },
  ],
});
