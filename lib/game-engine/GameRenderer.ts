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
import type {
  GameDocument,
  GameRuntimeState,
  RuntimeStepOptions,
} from "./types";

export type GameRendererOptions = {
  host: HTMLElement;
  document: GameDocument;
};

export class GameRenderer {
  private readonly host: HTMLElement;
  private app: Application | null = null;
  private scene = new Container();
  private runtime: GameRuntimeState;
  private destroyed = false;

  constructor(options: GameRendererOptions) {
    this.host = options.host;
    this.runtime = createRuntimeState(options.document);
  }

  async mount(document: GameDocument) {
    this.destroyed = false;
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
    await this.render(document);
  }

  async render(document: GameDocument) {
    if (!this.app || this.destroyed) {
      return;
    }

    const frame = createRenderFrame(document, this.runtime);
    this.app.renderer.resize(frame.width, frame.height);
    this.app.renderer.background.color = frame.backgroundColor;
    await this.renderFrame(frame);
  }

  async step(
    document: GameDocument,
    options: RuntimeStepOptions,
  ): Promise<GameRuntimeState> {
    if (this.destroyed) {
      return this.runtime;
    }

    this.runtime = stepRuntime(document, this.runtime, options);
    await this.render(document);
    return this.runtime;
  }

  destroy() {
    this.destroyed = true;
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
