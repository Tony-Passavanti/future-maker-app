import {
  Application,
  Assets,
  Container,
  Graphics,
  Sprite,
  Texture,
} from "pixi.js";

import { createRenderFrame, type RenderFrame, type RenderItem } from "./render";
import { createRuntimeState, stepRuntime } from "./runtime";
import type { GameDocument, GameRuntimeState, RuntimeInputState } from "./types";

export type GameRendererOptions = {
  host: HTMLElement;
  document: GameDocument;
};

export class GameRenderer {
  private readonly host: HTMLElement;
  private app: Application | null = null;
  private scene = new Container();
  private runtime: GameRuntimeState;
  private currentDocument: GameDocument;
  private input: RuntimeInputState = {
    moveX: 0,
    moveY: 0,
    interact: false,
  };
  private destroyed = false;
  private listening = false;
  private animationFrameId: number | null = null;
  private lastFrameTimeMs: number | null = null;

  constructor(options: GameRendererOptions) {
    this.host = options.host;
    this.currentDocument = options.document;
    this.runtime = createRuntimeState(options.document);
  }

  async mount(document: GameDocument) {
    this.destroyed = false;
    this.currentDocument = document;
    const frame = createRenderFrame(document, this.runtime);
    const app = new Application();
    await app.init({
      width: frame.width,
      height: frame.height,
      background: frame.backgroundColor,
      antialias: true,
      autoDensity: true,
      resolution: window.devicePixelRatio || 1,
    });

    if (this.destroyed) {
      app.destroy(true, {
        children: true,
        texture: false,
        textureSource: false,
      });
      return;
    }

    this.app = app;
    app.stage.addChild(this.scene);
    this.host.appendChild(app.canvas);
    this.bindInput();
    await this.render(document);
  }

  async render(document: GameDocument) {
    if (!this.app || this.destroyed) {
      return;
    }

    this.currentDocument = document;
    const frame = createRenderFrame(document, this.runtime);
    this.app.renderer.resize(frame.width, frame.height);
    this.app.renderer.background.color = frame.backgroundColor;
    await this.renderFrame(frame);
  }

  destroy() {
    this.destroyed = true;
    this.unbindInput();
    this.stopAnimationLoop();
    destroyRemovedChildren(this.scene);
    this.app?.destroy(true, {
      children: true,
      texture: false,
      textureSource: false,
    });
    this.app = null;
  }

  private async renderFrame(frame: RenderFrame) {
    if (this.destroyed) {
      return;
    }

    destroyRemovedChildren(this.scene);

    for (const item of frame.items) {
      const displayObject = await createDisplayObject(item);
      if (this.destroyed) {
        displayObject.destroy({
          children: true,
          texture: false,
          textureSource: false,
        });
        return;
      }

      this.scene.addChild(displayObject);
    }
  }

  private bindInput() {
    if (this.listening) {
      return;
    }

    window.addEventListener("keydown", this.handleKeyDown);
    window.addEventListener("keyup", this.handleKeyUp);
    this.listening = true;
  }

  private unbindInput() {
    if (!this.listening) {
      return;
    }

    window.removeEventListener("keydown", this.handleKeyDown);
    window.removeEventListener("keyup", this.handleKeyUp);
    this.listening = false;
  }

  private readonly handleKeyDown = (event: KeyboardEvent) => {
    if (isEditableKeyboardTarget(event.target)) {
      return;
    }
    if (event.repeat) {
      return;
    }

    if (!this.updateInput(event, true)) {
      return;
    }

    event.preventDefault();
    void this.stepAndRender(100);
    this.startAnimationLoop();
  };

  private readonly handleKeyUp = (event: KeyboardEvent) => {
    if (isEditableKeyboardTarget(event.target)) {
      return;
    }

    if (this.updateInput(event, false)) {
      this.startAnimationLoop();
    }
  };

  private updateInput(event: KeyboardEvent, active: boolean): boolean {
    switch (event.code) {
      case "ArrowLeft":
      case "KeyA":
        this.input.moveX = active ? -1 : 0;
        return true;
      case "ArrowRight":
      case "KeyD":
        this.input.moveX = active ? 1 : 0;
        return true;
      case "ArrowUp":
      case "KeyW":
        this.input.moveY = active ? -1 : 0;
        return true;
      case "ArrowDown":
      case "KeyS":
        this.input.moveY = active ? 1 : 0;
        return true;
      case "Enter":
      case "KeyE":
        this.input.interact = active;
        return true;
      case "Space":
        this.input.jump = active;
        return true;
      default:
        return false;
    }
  }

  private async stepAndRender(deltaMs: number) {
    if (!this.app || this.destroyed) {
      return;
    }

    this.runtime = stepRuntime(this.currentDocument, this.runtime, {
      input: this.input,
      deltaMs,
    });
    await this.render(this.currentDocument);
  }

  private startAnimationLoop() {
    if (this.animationFrameId !== null || this.destroyed) {
      return;
    }

    this.lastFrameTimeMs = null;
    this.animationFrameId = requestFrame(this.handleAnimationFrame);
  }

  private stopAnimationLoop() {
    if (this.animationFrameId === null) {
      return;
    }

    cancelFrame(this.animationFrameId);
    this.animationFrameId = null;
    this.lastFrameTimeMs = null;
  }

  private readonly handleAnimationFrame = (timestampMs: number) => {
    this.animationFrameId = null;
    const deltaMs =
      this.lastFrameTimeMs === null ? 16 : timestampMs - this.lastFrameTimeMs;
    this.lastFrameTimeMs = timestampMs;

    void this.stepAndRender(deltaMs).then(() => {
      if (this.shouldContinueAnimationLoop()) {
        this.animationFrameId = requestFrame(this.handleAnimationFrame);
        return;
      }

      this.lastFrameTimeMs = null;
    });
  };

  private shouldContinueAnimationLoop(): boolean {
    return (
      !this.destroyed &&
      (this.input.moveX !== 0 ||
        this.input.moveY !== 0 ||
        this.input.interact ||
        this.input.jump === true ||
        this.runtime.player.animationState === "jump")
    );
  }
}

const createDisplayObject = async (item: RenderItem) => {
  if (item.type === "asset") {
    const texture = await loadTexture(item.src);
    const sprite = new Sprite(texture);
    sprite.x = item.position.x;
    sprite.y = item.position.y;
    sprite.width = item.size.width;
    sprite.height = item.size.height;
    sprite.alpha = item.opacity;
    if (item.tint) {
      sprite.tint = item.tint;
    }

    return sprite;
  }

  const graphics = new Graphics();
  graphics.alpha = item.opacity;

  if (item.shape === "circle") {
    graphics
      .circle(
        item.position.x + item.size.width / 2,
        item.position.y + item.size.height / 2,
        Math.min(item.size.width, item.size.height) / 2,
      )
      .fill(item.color);
    return graphics;
  }

  graphics
    .rect(item.position.x, item.position.y, item.size.width, item.size.height)
    .fill(item.color);

  return graphics;
};

const destroyRemovedChildren = (container: Container) => {
  for (const child of container.removeChildren()) {
    child.destroy({
      children: true,
      texture: false,
      textureSource: false,
    });
  }
};

const loadTexture = async (src: string): Promise<Texture> =>
  src === "" ? Texture.WHITE : Assets.load<Texture>(src);

const requestFrame = (callback: FrameRequestCallback): number => {
  if (typeof window.requestAnimationFrame === "function") {
    return window.requestAnimationFrame(callback);
  }

  return window.setTimeout(() => callback(performance.now()), 16);
};

const cancelFrame = (id: number) => {
  if (typeof window.cancelAnimationFrame === "function") {
    window.cancelAnimationFrame(id);
    return;
  }

  window.clearTimeout(id);
};

const isEditableKeyboardTarget = (target: EventTarget | null): boolean => {
  if (!(target instanceof HTMLElement)) {
    return false;
  }

  return Boolean(
    target.closest(
      "input, textarea, select, button, a[href], [contenteditable='true'], [role='button']",
    ),
  );
};
