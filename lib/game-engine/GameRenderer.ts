import {
  Application,
  Assets,
  Container,
  Graphics,
  Sprite,
  Text,
  Texture,
} from "pixi.js";

import {
  createDocumentCameraViewport,
  createRenderFrame,
  type RenderCamera,
  type RenderFrame,
  type RenderItem,
} from "./render";
import { createRuntimeState, stepRuntime } from "./runtime";
import type {
  GameDocument,
  GameRuntimeState,
  RuntimeInputState,
} from "./types";

export type GameRuntimeView = {
  activePrompt: string;
  arcadeLives: number | null;
  arcadeScore: number | null;
  arcadeStatus: GameRuntimeState["status"];
  arcadeRetryCount: number | null;
  arcadeTimerMsRemaining: number | null;
  collectedItems: string[];
  collectedItemCount: number;
  containerStates: string[];
  openedInteractionIds: string[];
  sceneBackground: string;
  sceneId: string;
  playerPosition: {
    x: number;
    y: number;
  };
  camera: RenderCamera;
};

export type GameRendererOptions = {
  host: HTMLElement;
  document: GameDocument;
  interactive?: boolean;
  onRuntimeUpdate?: (view: GameRuntimeView) => void;
};

export class GameRenderer {
  private readonly host: HTMLElement;
  private app: Application | null = null;
  private scene = new Container();
  private runtime: GameRuntimeState;
  private currentDocument: GameDocument;
  private displayObjects = new Map<string, RenderDisplayObjectRecord>();
  private readonly interactive: boolean;
  private readonly onRuntimeUpdate?: (view: GameRuntimeView) => void;
  private input: RuntimeInputState = {
    moveX: 0,
    moveY: 0,
    interact: false,
  };
  private destroyed = false;
  private listening = false;
  private animationFrameId: number | null = null;
  private lastFrameTimeMs: number | null = null;
  private pressedKeys = new Set<string>();

  constructor(options: GameRendererOptions) {
    this.host = options.host;
    this.currentDocument = options.document;
    this.runtime = createRuntimeState(options.document);
    this.interactive = options.interactive ?? true;
    this.onRuntimeUpdate = options.onRuntimeUpdate;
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
    if (this.interactive) {
      this.bindInput();
    }
    await this.render(document);
    if (this.shouldTickWithoutInput()) {
      this.startAnimationLoop();
    }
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
    if (!this.app || this.destroyed) {
      return;
    }

    this.syncHostRuntimeView();
  }

  destroy() {
    this.destroyed = true;
    this.unbindInput();
    this.stopAnimationLoop();
    this.destroyCachedDisplayObjects();
    if (typeof this.app?.stop === "function") {
      this.app.stop();
    }
    this.app?.destroy(true, {
      children: true,
      texture: false,
      textureSource: false,
    });
    this.app = null;
  }

  async retryArcadeRun() {
    if (this.runtime.status !== "game-over") {
      return;
    }

    const previousInput = this.input;
    this.input = {
      ...previousInput,
      retry: true,
    };

    try {
      await this.stepAndRender(16);
    } finally {
      this.input = {
        ...previousInput,
        retry: false,
      };
    }

    if (this.shouldTickWithoutInput()) {
      this.startAnimationLoop();
    }
  }

  private async renderFrame(frame: RenderFrame) {
    if (this.destroyed) {
      return;
    }

    this.scene.x = -frame.camera.x;
    this.scene.y = -frame.camera.y;

    const previousDisplayObjects = this.displayObjects;
    const nextDisplayObjects = new Map<string, RenderDisplayObjectRecord>();
    this.displayObjects = nextDisplayObjects;
    this.scene.removeChildren();

    for (const item of frame.items) {
      const signature = getDisplayObjectSignature(item);
      const previousRecord = previousDisplayObjects.get(item.id);
      previousDisplayObjects.delete(item.id);
      let displayObject = previousRecord?.displayObject;
      if (!displayObject || previousRecord?.signature !== signature) {
        if (displayObject) {
          destroyDisplayObject(displayObject);
        }
        displayObject = await createDisplayObject(item);
      } else {
        updateDisplayObject(displayObject, item);
      }

      if (this.destroyed) {
        destroyDisplayObject(displayObject);
        for (const previousRecord of previousDisplayObjects.values()) {
          destroyDisplayObject(previousRecord.displayObject);
        }
        return;
      }

      nextDisplayObjects.set(item.id, {
        displayObject,
        signature,
      });
      this.scene.addChild(displayObject);
    }

    for (const previousRecord of previousDisplayObjects.values()) {
      destroyDisplayObject(previousRecord.displayObject);
    }
  }

  private destroyCachedDisplayObjects() {
    for (const record of this.displayObjects.values()) {
      destroyDisplayObject(record.displayObject);
    }
    this.displayObjects.clear();
    this.scene.removeChildren();
  }

  private bindInput() {
    if (this.listening) {
      return;
    }

    window.addEventListener("keydown", this.handleKeyDown);
    window.addEventListener("keyup", this.handleKeyUp);
    window.addEventListener("blur", this.handleWindowBlur);
    this.listening = true;
  }

  private unbindInput() {
    if (!this.listening) {
      return;
    }

    window.removeEventListener("keydown", this.handleKeyDown);
    window.removeEventListener("keyup", this.handleKeyUp);
    window.removeEventListener("blur", this.handleWindowBlur);
    this.listening = false;
  }

  private readonly handleKeyDown = (event: KeyboardEvent) => {
    if (isEditableKeyboardTarget(event.target)) {
      return;
    }
    if (!isGameInputCode(event.code)) {
      return;
    }

    event.preventDefault();
    if (event.repeat) {
      return;
    }

    if (!this.updatePressedKey(event.code, true)) {
      return;
    }

    this.syncInputFromPressedKeys();
    this.startAnimationLoop();
  };

  private readonly handleKeyUp = (event: KeyboardEvent) => {
    if (this.updatePressedKey(event.code, false)) {
      this.syncInputFromPressedKeys();
      this.startAnimationLoop();
    }
  };

  private readonly handleWindowBlur = () => {
    if (this.pressedKeys.size === 0) {
      return;
    }

    this.pressedKeys.clear();
    this.syncInputFromPressedKeys();
    this.startAnimationLoop();
  };

  private updatePressedKey(code: string, active: boolean): boolean {
    if (!isGameInputCode(code)) {
      return false;
    }

    if (active) {
      if (this.pressedKeys.has(code)) {
        return false;
      }
      this.pressedKeys.add(code);
      return true;
    }

    if (!this.pressedKeys.has(code)) {
      return false;
    }
    this.pressedKeys.delete(code);
    return true;
  }

  private syncInputFromPressedKeys() {
    const left =
      this.pressedKeys.has("ArrowLeft") || this.pressedKeys.has("KeyA");
    const right =
      this.pressedKeys.has("ArrowRight") || this.pressedKeys.has("KeyD");
    const up = this.pressedKeys.has("ArrowUp") || this.pressedKeys.has("KeyW");
    const down =
      this.pressedKeys.has("ArrowDown") || this.pressedKeys.has("KeyS");
    const retry =
      this.runtime.status === "game-over" &&
      (this.pressedKeys.has("Space") ||
        this.pressedKeys.has("Enter") ||
        this.pressedKeys.has("KeyR"));
    const isSoftShooter = hasSoftShooterArcadeLoop(this.currentDocument);
    const fire =
      isSoftShooter &&
      this.runtime.status !== "game-over" &&
      (this.pressedKeys.has("Space") || this.pressedKeys.has("KeyF"));
    const jump = !isSoftShooter && this.pressedKeys.has("Space");

    this.input = {
      moveX: (right ? 1 : 0) - (left ? 1 : 0),
      moveY: (down ? 1 : 0) - (up ? 1 : 0),
      interact: this.pressedKeys.has("Enter") || this.pressedKeys.has("KeyE"),
      jump,
      retry,
      fire,
    };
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
        this.input.retry === true ||
        this.input.fire === true ||
        this.runtime.player.animationState === "jump" ||
        this.shouldTickWithoutInput())
    );
  }

  private shouldTickWithoutInput(): boolean {
    if (!this.interactive) {
      return false;
    }

    if (
      this.runtime.status === "completed" ||
      this.runtime.status === "game-over"
    ) {
      return Boolean(this.runtime.arcade?.catchEffect);
    }

    return (
      Boolean(this.runtime.arcade?.catchEffect) ||
      hasActiveFallingMotion(this.currentDocument, this.runtime) ||
      hasActivePatrolMotion(this.currentDocument, this.runtime) ||
      hasArcadeSpawner(this.currentDocument, this.runtime) ||
      hasActiveArcadeTimer(this.currentDocument, this.runtime)
    );
  }

  private syncHostRuntimeView() {
    const view = createRuntimeView(this.currentDocument, this.runtime);
    const hazardCounts = getArcadeHazardRuntimeCounts(
      this.currentDocument,
      this.runtime,
    );
    this.host.dataset.activePrompt = view.activePrompt;
    this.host.dataset.arcadeLives = view.arcadeLives?.toString() ?? "";
    this.host.dataset.arcadeScore = view.arcadeScore?.toString() ?? "";
    this.host.dataset.arcadeStatus = view.arcadeStatus;
    this.host.dataset.arcadeRetryCount =
      view.arcadeRetryCount?.toString() ?? "";
    this.host.dataset.arcadeTimerMs =
      view.arcadeTimerMsRemaining?.toString() ?? "";
    this.host.dataset.arcadeActiveHazards =
      hazardCounts.active.toString();
    this.host.dataset.arcadeWarningHazards =
      hazardCounts.warning.toString();
    this.host.dataset.collectedItems = view.collectedItems.join(",");
    this.host.dataset.collectedItemCount = view.collectedItemCount.toString();
    this.host.dataset.containerStates = view.containerStates.join(",");
    this.host.dataset.openedInteractions = view.openedInteractionIds.join(",");
    this.host.dataset.playerX = Math.round(view.playerPosition.x).toString();
    this.host.dataset.playerY = Math.round(view.playerPosition.y).toString();
    this.host.dataset.cameraX = Math.round(view.camera.x).toString();
    this.host.dataset.cameraY = Math.round(view.camera.y).toString();
    this.host.dataset.viewportWidth = Math.round(view.camera.width).toString();
    this.host.dataset.viewportHeight = Math.round(
      view.camera.height,
    ).toString();
    this.host.dataset.sceneBackground = view.sceneBackground;
    this.host.dataset.sceneId = view.sceneId;
    this.onRuntimeUpdate?.(view);
  }
}

export const createRuntimeView = (
  document: GameDocument,
  runtime: GameRuntimeState,
): GameRuntimeView => {
  const scene = document.scenes.find(
    (candidate) => candidate.id === runtime.sceneId,
  );
  const containerStates =
    scene?.entities
      .filter((entity) => entity.components.container)
      .map(
        (entity) =>
          `${entity.id}:${runtime.openedInteractionIds.has(entity.id) ? "open" : "closed"}`,
      ) ?? [];
  const collectedItems = Array.from(runtime.collectedItemIds).sort();
  const openedInteractionIds = Array.from(runtime.openedInteractionIds).sort();
  const camera = scene
    ? createDocumentCameraViewport(document, scene, runtime)
    : { x: 0, y: 0, width: 0, height: 0 };

  return {
    activePrompt: runtime.activePrompt ?? "",
    arcadeLives: runtime.arcade?.lives ?? null,
    arcadeScore: runtime.arcade?.score ?? null,
    arcadeStatus: runtime.status,
    arcadeRetryCount: runtime.arcade?.retryCount ?? null,
    arcadeTimerMsRemaining: runtime.arcade?.timerMsRemaining ?? null,
    collectedItems,
    collectedItemCount: collectedItems.length,
    containerStates,
    openedInteractionIds,
    sceneBackground: scene?.world.backgroundColor ?? "",
    sceneId: runtime.sceneId,
    playerPosition: { ...runtime.player.position },
    camera,
  };
};

const getArcadeHazardRuntimeCounts = (
  document: GameDocument,
  runtime: GameRuntimeState,
) => {
  const scene = document.scenes.find(
    (candidate) => candidate.id === runtime.sceneId,
  );
  const hazardIds =
    scene?.entities
      .filter(
        (entity) =>
          entity.components.arcadeObject?.role === "avoid" &&
          entity.components.spawner?.objectRole === "avoid",
      )
      .map((entity) => entity.id) ?? [];

  return {
    active: hazardIds.filter(
      (entityId) => runtime.entitiesById[entityId]?.active,
    ).length,
    warning: hazardIds.filter(
      (entityId) => runtime.arcade?.spawners?.[entityId]?.warning,
    ).length,
  };
};

const isGameInputCode = (code: string): boolean => {
  switch (code) {
    case "ArrowLeft":
    case "KeyA":
    case "ArrowRight":
    case "KeyD":
    case "ArrowUp":
    case "KeyW":
    case "ArrowDown":
    case "KeyS":
    case "Enter":
    case "KeyE":
    case "Space":
    case "KeyF":
    case "KeyR":
      return true;
    default:
      return false;
  }
};

const hasSoftShooterArcadeLoop = (document: GameDocument): boolean =>
  document.systems.some(
    (system) =>
      system.id === "arcade-loop" &&
      system.enabled &&
      system.mode === "soft-shooter",
  );

const hasActiveFallingMotion = (
  document: GameDocument,
  runtime: GameRuntimeState,
): boolean => {
  const scene = document.scenes.find(
    (candidate) => candidate.id === runtime.sceneId,
  );

  return (
    scene?.entities.some((entity) => {
      const runtimeEntity = runtime.entitiesById[entity.id];
      return Boolean(entity.components.fallingMotion && runtimeEntity?.active);
    }) ?? false
  );
};

const hasActivePatrolMotion = (
  document: GameDocument,
  runtime: GameRuntimeState,
): boolean => {
  const scene = document.scenes.find(
    (candidate) => candidate.id === runtime.sceneId,
  );

  return (
    scene?.entities.some((entity) => {
      const runtimeEntity = runtime.entitiesById[entity.id];
      return Boolean(entity.components.patrolMotion && runtimeEntity?.active);
    }) ?? false
  );
};

const hasActiveArcadeTimer = (
  document: GameDocument,
  runtime: GameRuntimeState,
): boolean =>
  Boolean(
    runtime.arcade &&
    document.systems.some(
      (system) => system.id === "arcade-loop" && system.enabled && system.timer,
    ),
  );

const hasArcadeSpawner = (
  document: GameDocument,
  runtime: GameRuntimeState,
): boolean => {
  if (!runtime.arcade) {
    return false;
  }

  const scene = document.scenes.find(
    (candidate) => candidate.id === runtime.sceneId,
  );

  return (
    scene?.entities.some((entity) => Boolean(entity.components.spawner)) ??
    false
  );
};

type RenderDisplayObject = Sprite | Graphics | Text;

type RenderDisplayObjectRecord = {
  displayObject: RenderDisplayObject;
  signature: string;
};

const createDisplayObject = async (
  item: RenderItem,
): Promise<RenderDisplayObject> => {
  if (item.type === "asset") {
    const texture = await loadTexture(item.src);
    const sprite = new Sprite(texture);
    updateAssetSprite(sprite, item);

    return sprite;
  }

  if (item.type === "text") {
    const text = new Text({
      text: item.text,
      style: {
        fill: item.color,
        fontFamily: "Arial, sans-serif",
        fontSize: item.fontSize,
        fontWeight: "600",
        wordWrap: true,
        wordWrapWidth: item.maxWidth,
        align: item.align,
      },
      anchor: item.anchor,
    });
    updateTextDisplayObject(text, item);

    return text;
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

const updateDisplayObject = (
  displayObject: RenderDisplayObject,
  item: RenderItem,
) => {
  if (item.type === "asset" && displayObject instanceof Sprite) {
    updateAssetSprite(displayObject, item);
  }
  if (item.type === "text" && displayObject instanceof Text) {
    updateTextDisplayObject(displayObject, item);
  }
};

const updateAssetSprite = (
  sprite: Sprite,
  item: Extract<RenderItem, { type: "asset" }>,
) => {
  sprite.x = item.position.x;
  sprite.y = item.position.y;
  sprite.width = item.size.width;
  sprite.height = item.size.height;
  sprite.alpha = item.opacity;
  sprite.tint = item.tint ?? 0xffffff;
};

const updateTextDisplayObject = (
  text: Text,
  item: Extract<RenderItem, { type: "text" }>,
) => {
  text.text = item.text;
  text.anchor = item.anchor;
  text.x = item.position.x;
  text.y = item.position.y;
  text.alpha = item.opacity;
};

const getDisplayObjectSignature = (item: RenderItem): string => {
  if (item.type === "asset") {
    return `asset:${item.src}`;
  }

  if (item.type === "text") {
    return "text";
  }

  return [
    "primitive",
    item.shape,
    item.color,
    item.opacity,
    item.position.x,
    item.position.y,
    item.size.width,
    item.size.height,
  ].join(":");
};

const destroyDisplayObject = (displayObject: RenderDisplayObject) => {
  displayObject.destroy({
    children: true,
    texture: false,
    textureSource: false,
  });
};

const loadTexture = async (src: string): Promise<Texture> => {
  if (src === "") {
    return Texture.WHITE;
  }

  try {
    return await Assets.load<Texture>(src);
  } catch (error) {
    console.warn("Failed to load Pixi asset texture:", src, error);
    return Texture.WHITE;
  }
};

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
