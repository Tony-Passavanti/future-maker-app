import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { deflateSync, inflateSync } from "node:zlib";

import { describe, expect, it } from "vitest";

import { buildStarterPromptCreationOutcome } from "@/lib/starter-prompts/starterGeneration";

import { createDefaultGameDocument } from "./defaultDocument";
import { applyGameDocumentOperations } from "./operations";
import { createRenderFrame } from "./render";
import {
  ARCADE_SPAWN_WARNING_DURATION_MS,
  createRuntimeState,
  stepRuntime,
} from "./runtime";

describe("V1 game render frame", () => {
  it("sorts render items by layer and scene order", () => {
    const document = createDefaultGameDocument();
    const runtime = createRuntimeState(document);

    const frame = createRenderFrame(document, runtime);

    expect(frame.backgroundColor).toBe("#8fcf7a");
    expect(frame.items[0]).toEqual(
      expect.objectContaining({
        id: "terrain:forest-crossing:0:0:base",
        type: "asset",
        layer: -100,
      }),
    );
    expect(
      frame.items.find((item) => item.id === "bridge-crossing-01"),
    ).toEqual(
      expect.objectContaining({
        type: "asset",
        assetId: "bridge-crossing-01",
        layer: 0,
      }),
    );
    expect(frame.items.at(-1)).toEqual(
      expect.objectContaining({
        id: "tree-large-02-canopy",
        layer: 20,
      }),
    );
  });

  it("preserves valid asset render items", () => {
    const document = createDefaultGameDocument();

    const frame = createRenderFrame(document, createRuntimeState(document));

    expect(frame.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "player",
          type: "asset",
          assetId: "hero-sprite",
          src: "/game-engine-assets/player/idle/right.png",
          animation: "idle-right",
          opacity: 1,
        }),
      ]),
    );
    expect(
      readPngStats(
        join(process.cwd(), "public/game-engine-assets/player/idle/right.png"),
      ),
    ).toEqual({
      width: 379,
      height: 722,
      hasNonTransparentPixel: true,
    });
  });

  it("renders transient arcade presentation through manifest assets", () => {
    const document = createDefaultGameDocument();
    document.assets.push({
      id: "catch-effect",
      kind: "image",
      src: "/game-engine-assets/effects/catch-effect.png",
      animations: [
        {
          name: "play",
          frames: [
            "/game-engine-assets/effects/catch-effect-01.png",
            "/game-engine-assets/effects/catch-effect-02.png",
          ],
          frameDurationMs: 100,
        },
      ],
      source: { type: "shared-warehouse", role: "effect" },
    });
    document.systems.push({
      id: "arcade-loop",
      enabled: true,
      mode: "catch-avoid",
      score: { start: 0, min: 0, max: 9999 },
      lives: { start: 3, min: 0, max: 3 },
      retry: { enabled: true },
      presentation: { catchEffectAssetId: "catch-effect" },
    });
    const runtime = createRuntimeState(document);
    runtime.arcade!.catchEffect = {
      assetId: "catch-effect",
      position: { x: 128, y: 128 },
      size: { width: 48, height: 48 },
      elapsedMs: 100,
      durationMs: 200,
    };

    const frame = createRenderFrame(document, runtime);

    expect(frame.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "arcade:presentation:catch-effect",
          type: "asset",
          assetId: "catch-effect",
          src: "/game-engine-assets/effects/catch-effect-02.png",
          position: { x: 104, y: 104 },
          size: { width: 48, height: 48 },
        }),
      ]),
    );
  });

  it("keeps a spawn warning visible until activation starts fully offscreen", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const arcadeSystem = outcome.document.systems.find(
      (system) => system.id === "arcade-loop",
    );
    if (arcadeSystem?.id !== "arcade-loop") {
      throw new Error("Expected arcade loop system.");
    }
    const configured = applyGameDocumentOperations(outcome.document, {
      schemaVersion: 1,
      operations: [
        {
          type: "copy-shared-catalog-asset",
          catalogEntryId: "storm-warning-marker-01",
        },
        {
          type: "set-arcade-presentation",
          presentation: {
            ...(arcadeSystem.presentation ?? {}),
            hazardWarningAssetId: "storm-warning-marker-01",
          },
        },
      ],
    });
    expect(configured.ok).toBe(true);
    if (!configured.ok) {
      throw new Error(
        configured.issues.map((issue) => issue.message).join("\n"),
      );
    }
    const avoidSpawner = configured.document.scenes[0].entities.find(
      (entity) => entity.components.spawner?.objectRole === "avoid",
    );
    const motion = avoidSpawner?.components.fallingMotion;
    const spawner = avoidSpawner?.components.spawner;
    const size = avoidSpawner?.components.transform?.size;
    if (!avoidSpawner || !motion || !spawner || !size) {
      throw new Error("Expected built-in avoid spawner.");
    }
    expect(motion.resetY).toBeLessThan(0);

    let runtime = createRuntimeState(configured.document);
    for (let elapsedMs = 0; elapsedMs < spawner.intervalMs; elapsedMs += 100) {
      runtime = stepRuntime(configured.document, runtime, {
        input: { moveX: 0, moveY: 0, interact: false },
        deltaMs: Math.min(100, spawner.intervalMs - elapsedMs),
      });
    }
    const warnedSpawner = Object.entries(runtime.arcade?.spawners ?? {}).find(
      ([, state]) => state.warning,
    );
    const warnedEntityId = warnedSpawner?.[0];
    const warning = warnedSpawner?.[1].warning;
    expect(warning).toEqual(
      expect.objectContaining({
        elapsedMs: 0,
        durationMs: ARCADE_SPAWN_WARNING_DURATION_MS,
      }),
    );
    expect(runtime.entitiesById[warnedEntityId!].active).toBe(false);

    const warningItem = createRenderFrame(
      configured.document,
      runtime,
    ).items.find(
      (item) => item.id === `arcade:presentation:warning:${warnedEntityId}`,
    );
    if (!warningItem || warningItem.type === "text") {
      throw new Error("Expected warning marker render item.");
    }
    expect(warningItem).toEqual(
      expect.objectContaining({
        position: {
          x: warning!.position.x - warning!.size.width / 2,
          y: 0,
        },
        size: warning!.size,
      }),
    );
    expect(
      warningItem!.position.y + warningItem!.size.height,
    ).toBeLessThanOrEqual(configured.document.scenes[0].world.size.height);

    for (
      let elapsedMs = 0;
      elapsedMs < ARCADE_SPAWN_WARNING_DURATION_MS - 1;
      elapsedMs += 100
    ) {
      runtime = stepRuntime(configured.document, runtime, {
        input: { moveX: 0, moveY: 0, interact: false },
        deltaMs: Math.min(
          100,
          ARCADE_SPAWN_WARNING_DURATION_MS - 1 - elapsedMs,
        ),
      });
    }
    expect(runtime.arcade?.spawners?.[warnedEntityId!].warning).toBeDefined();
    expect(runtime.entitiesById[warnedEntityId!].active).toBe(false);

    runtime = stepRuntime(configured.document, runtime, {
      input: { moveX: 0, moveY: 0, interact: false },
      deltaMs: 1,
    });
    expect(
      runtime.arcade?.spawners?.[warnedEntityId!].warning,
    ).toBeUndefined();
    expect(runtime.entitiesById[warnedEntityId!]).toEqual(
      expect.objectContaining({
        active: true,
        position: {
          x: warning!.position.x - size.width / 2,
          y: warning!.startPosition.y,
        },
      }),
    );
  });

  it("renders warning markers at top left and right entry edges", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Warning Edges",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "11-13",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const document = outcome.document;
    document.assets.push({
      id: "warning-marker",
      kind: "image",
      src: "/game-engine-assets/effects/warning-marker.png",
      animations: [],
      source: { type: "shared-warehouse", role: "effect" },
    });
    document.systems = document.systems.map((system) =>
      system.id === "arcade-loop"
        ? {
            ...system,
            presentation: {
              ...(system.presentation ?? {}),
              hazardWarningAssetId: "warning-marker",
            },
          }
        : system,
    );
    const scene = document.scenes[0];
    const avoidSpawner = scene.entities.find(
      (entity) => entity.components.spawner?.objectRole === "avoid",
    );
    const warningAssetId = "warning-marker";
    if (!avoidSpawner || !warningAssetId) {
      throw new Error("Expected avoid spawner and warning asset.");
    }
    const runtime = createRuntimeState(document);
    const spawnerState = runtime.arcade!.spawners![avoidSpawner.id];
    const cases = [
      {
        edge: "top",
        center: { x: 120, y: 0 },
        expected: { x: 96, y: 0 },
      },
      {
        edge: "left",
        center: { x: 0, y: 160 },
        expected: { x: 0, y: 136 },
      },
      {
        edge: "right",
        center: { x: scene.world.size.width, y: 160 },
        expected: { x: scene.world.size.width - 48, y: 136 },
      },
    ] as const;

    for (const entryCase of cases) {
      spawnerState.warning = {
        assetId: warningAssetId,
        position: entryCase.center,
        size: { width: 48, height: 48 },
        elapsedMs: 0,
        durationMs: ARCADE_SPAWN_WARNING_DURATION_MS,
        entryEdge: entryCase.edge,
      } as typeof spawnerState.warning;

      const item = createRenderFrame(document, runtime).items.find(
        (candidate) =>
          candidate.id === `arcade:presentation:warning:${avoidSpawner.id}`,
      );
      expect(item).toEqual(
        expect.objectContaining({ position: entryCase.expected }),
      );
    }
  });

  it("renders a built-in warning when no presentation asset is configured", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Built-in Warning",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "8-10",
    });
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const arcadeDocument = outcome.document;
    const avoidSpawner = arcadeDocument.scenes[0].entities.find(
      (entity) => entity.components.spawner?.objectRole === "avoid",
    );
    if (!avoidSpawner) {
      throw new Error("Expected avoid spawner.");
    }
    const runtime = createRuntimeState(arcadeDocument);
    runtime.arcade!.spawners![avoidSpawner.id].warning = {
      position: { x: 120, y: 0 },
      size: { width: 48, height: 48 },
      elapsedMs: 0,
      durationMs: ARCADE_SPAWN_WARNING_DURATION_MS,
      entryEdge: "top",
      profile: "straight",
      startPosition: { x: 96, y: -48 },
      velocity: { x: 0, y: 120 },
      exitEdge: "bottom",
      weavePhase: 0,
      weaveAmplitude: 32,
      weaveFrequency: 0.5,
    } as never;

    const warningItem = createRenderFrame(arcadeDocument, runtime).items.find(
      (item) => item.id === `arcade:presentation:warning:${avoidSpawner.id}`,
    );

    expect(warningItem).toEqual(
      expect.objectContaining({
        type: "primitive",
        position: { x: 96, y: 0 },
        size: { width: 48, height: 48 },
      }),
    );
  });

  it("preserves valid primitive render items", () => {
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
      opacity: 0.75,
    };

    const frame = createRenderFrame(document, createRuntimeState(document));

    expect(frame.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "player",
          type: "primitive",
          shape: "rectangle",
          color: "#2563eb",
          opacity: 0.75,
        }),
      ]),
    );
  });

  it("renders generated maze-dot starter terrain, dots, and patrol hazards", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Tiny Dot Reef",
      prompt: "make a game where a fish swims and eats tiny dots",
      ageBand: "5-7",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected maze/dot starter prompt creation.");
    }

    const frame = createRenderFrame(
      outcome.document,
      createRuntimeState(outcome.document),
    );

    expect(frame.backgroundColor).toBe("#0f766e");
    expect(frame.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "terrain:maze-dot-field:0:0:base",
          type: "asset",
          layer: -100,
        }),
        expect.objectContaining({
          id: "dot-pellet-a",
          type: "primitive",
          shape: "circle",
          color: "#fde68a",
        }),
        expect.objectContaining({
          id: "patrol-hazard",
          type: "asset",
          assetId: "rock-small-01",
        }),
      ]),
    );
  });

  it("uses a quarter-map camera viewport centered on the player", () => {
    const document = createDefaultGameDocument();
    const runtime = createRuntimeState(document);
    const playerEntity = runtime.entitiesById[runtime.playerEntityId];
    playerEntity.position = { x: 939, y: 619 };
    runtime.player.position = { ...playerEntity.position };

    const frame = createRenderFrame(document, runtime);

    expect(frame.width).toBe(960);
    expect(frame.height).toBe(640);
    expect(frame.camera).toEqual({
      x: 480,
      y: 320,
      width: 960,
      height: 640,
    });
  });

  it("uses a full-world fixed camera for arcade scenes", () => {
    const outcome = buildStarterPromptCreationOutcome({
      gameName: "Star Catcher",
      prompt: "catch falling stars and avoid rocks",
      ageBand: "5-7",
    });
    expect(outcome.kind).toBe("create");
    if (outcome.kind !== "create") {
      throw new Error("Expected arcade starter prompt creation.");
    }
    const runtime = createRuntimeState(outcome.document);
    const playerEntity = runtime.entitiesById[runtime.playerEntityId];
    playerEntity.position = { x: 500, y: 400 };
    runtime.player.position = { ...playerEntity.position };

    const frame = createRenderFrame(outcome.document, runtime);

    expect(frame.width).toBe(640);
    expect(frame.height).toBe(480);
    expect(frame.camera).toEqual({
      x: 0,
      y: 0,
      width: 640,
      height: 480,
    });
  });

  it("selects the player animation frame from runtime state and document assets", () => {
    const document = createDefaultGameDocument();
    const playerAsset = document.assets.find(
      (asset) => asset.id === "hero-sprite",
    );
    const walkAnimation = playerAsset?.animations.find(
      (animation) => animation.name === "walk-down-right",
    );
    if (!walkAnimation) {
      throw new Error("Expected hero-sprite to include walk-down-right.");
    }
    walkAnimation.frames = [
      "/custom-player/walk-down-right-1.png",
      "/custom-player/walk-down-right-2.png",
      "/custom-player/walk-down-right-3.png",
    ];
    walkAnimation.frameDurationMs = 120;

    const runtime = createRuntimeState(document);
    runtime.player.animationState = "walk";
    runtime.player.facing = "down-right" as typeof runtime.player.facing;
    (
      runtime.player as typeof runtime.player & { animationElapsedMs: number }
    ).animationElapsedMs = 130;

    const frame = createRenderFrame(document, runtime);
    const playerItem = frame.items.find((item) => item.id === "player");

    expect(playerItem).toEqual(
      expect.objectContaining({
        id: "player",
        type: "asset",
        assetId: "hero-sprite",
        animation: "walk-down-right",
        src: "/custom-player/walk-down-right-2.png",
      }),
    );
  });

  it("falls back to the asset source when the selected animation has no usable frame", () => {
    const document = createDefaultGameDocument();
    const playerAsset = document.assets.find(
      (asset) => asset.id === "hero-sprite",
    );
    const walkAnimation = playerAsset?.animations.find(
      (animation) => animation.name === "walk-down",
    );
    if (!playerAsset || !walkAnimation) {
      throw new Error("Expected hero-sprite to include walk-down.");
    }
    walkAnimation.frames = [];

    const runtime = createRuntimeState(document);
    runtime.player.animationState = "walk";
    runtime.player.facing = "down";

    const frame = createRenderFrame(document, runtime);
    const playerItem = frame.items.find((item) => item.id === "player");

    expect(playerItem).toEqual(
      expect.objectContaining({
        id: "player",
        type: "asset",
        assetId: "hero-sprite",
        animation: "walk-down",
        src: playerAsset.src,
      }),
    );
  });

  it("renders starter terrain tiles from document asset references", () => {
    const document = createDefaultGameDocument();
    const frame = createRenderFrame(document, createRuntimeState(document));
    const boundaryAsset = document.assets.find(
      (asset) => asset.id === "forest-boundary-01",
    );
    const waterAsset = document.assets.find(
      (asset) => asset.id === "water-connect-06",
    );
    const pathAsset = document.assets.find(
      (asset) => asset.id === "dirt-connect-10",
    );

    expect(boundaryAsset).toBeDefined();
    expect(waterAsset).toBeDefined();
    expect(pathAsset).toBeDefined();
    expect(frame.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "terrain:forest-crossing:0:0:base",
          type: "asset",
          assetId: "forest-boundary-01",
          src: boundaryAsset?.src,
          position: { x: 0, y: 0 },
          size: { width: 64, height: 64 },
          layer: -100,
        }),
        expect.objectContaining({
          id: "terrain:forest-crossing:15:1:overlay",
          type: "asset",
          assetId: "water-connect-06",
          src: waterAsset?.src,
          position: { x: 960, y: 64 },
          size: { width: 64, height: 64 },
          layer: -99,
        }),
        expect.objectContaining({
          id: "terrain:forest-crossing:27:2:overlay",
          type: "asset",
          assetId: "dirt-connect-10",
          src: pathAsset?.src,
          position: { x: 1728, y: 128 },
          size: { width: 64, height: 64 },
          layer: -99,
        }),
      ]),
    );
  });

  it("renders the default starter without primitive items", () => {
    const document = createDefaultGameDocument();
    const frame = createRenderFrame(document, createRuntimeState(document));

    expect(frame.items.some((item) => item.type === "primitive")).toBe(false);
  });

  it("keeps generated terrain ids outside the entity id namespace", () => {
    const document = createDefaultGameDocument();
    document.scenes[0].entities.push({
      id: "terrain-forest-crossing-0-0-base",
      name: "Terrain Named Decoration",
      kind: "decoration",
      components: {
        transform: {
          position: { x: 64, y: 64 },
          size: { width: 16, height: 16 },
          layer: 1,
        },
        visual: {
          mode: "asset",
          assetId: "gem-01",
          opacity: 1,
        },
      },
    });

    const frame = createRenderFrame(document, createRuntimeState(document));

    expect(frame.items.map((item) => item.id)).toEqual(
      expect.arrayContaining([
        "terrain:forest-crossing:0:0:base",
        "terrain-forest-crossing-0-0-base",
      ]),
    );
  });

  it("uses player jump height while rendering a jump frame", () => {
    const document = createDefaultGameDocument();
    document.scenes = document.scenes.map((scene) => ({
      ...scene,
      entities: scene.entities.map((entity) =>
        entity.id === "player"
          ? {
              ...entity,
              components: {
                ...entity.components,
                playerControl: {
                  ...entity.components.playerControl!,
                  jumpVisualHeight: 96,
                },
              },
            }
          : entity,
      ),
    }));
    const runtime = createRuntimeState(document);
    runtime.player.animationState = "jump";
    runtime.player.jumpElapsedMs = 200;

    const frame = createRenderFrame(document, runtime);
    const playerItem = frame.items.find((item) => item.id === "player");

    expect(playerItem?.position.y).toBe(960);
  });

  it("renders opened containers with their open asset", () => {
    const result = applyGameDocumentOperations(createDefaultGameDocument(), {
      schemaVersion: 1,
      operations: [
        {
          type: "add-container",
          sceneId: "forest-crossing",
          entityId: "render-test-chest",
          closedAssetId: "treasure-chest-closed",
          openAssetId: "treasure-chest-open",
          position: { x: 544, y: 992 },
          prompt: "Press Enter to Open",
          rewardItemIds: ["gem-01"],
        },
      ],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }

    const runtime = createRuntimeState(result.document);
    runtime.openedInteractionIds.add("render-test-chest");

    const frame = createRenderFrame(result.document, runtime);

    expect(frame.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "render-test-chest",
          type: "asset",
          assetId: "treasure-chest-open",
        }),
      ]),
    );
  });

  it("renders active prompts with readable centered banner text", () => {
    const document = createDefaultGameDocument();
    const runtime = createRuntimeState(document);
    runtime.activePrompt = "Talk";

    const frame = createRenderFrame(document, runtime);
    const promptText = frame.items.find(
      (item) => item.id === "ui:active-prompt:text",
    );
    const expectedTextPosition = {
      x: frame.camera.x + frame.camera.width / 2,
      y: frame.camera.y + frame.camera.height - 80,
    };

    expect(promptText).toEqual(
      expect.objectContaining({
        type: "text",
        text: "Talk",
        align: "center",
        anchor: { x: 0.5, y: 0.5 },
        maxWidth: 256,
        position: expectedTextPosition,
      }),
    );
    if (promptText?.type !== "text") {
      throw new Error("Expected active prompt text render item.");
    }

    expect(relativeLuminance(promptText.color)).toBeGreaterThan(0.8);
  });

  it("renders closed containers with their closed asset", () => {
    const result = applyGameDocumentOperations(createDefaultGameDocument(), {
      schemaVersion: 1,
      operations: [
        {
          type: "add-container",
          sceneId: "forest-crossing",
          entityId: "render-test-chest",
          closedAssetId: "treasure-chest-closed",
          openAssetId: "treasure-chest-open",
          position: { x: 544, y: 992 },
          prompt: "Press Enter to Open",
          rewardItemIds: ["gem-01"],
        },
      ],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error(result.issues.map((issue) => issue.message).join("\n"));
    }
    const chest = result.document.scenes[0].entities.find(
      (entity) => entity.id === "render-test-chest",
    );
    if (chest?.components.visual?.mode !== "asset") {
      throw new Error("Expected render-test-chest to have an asset visual.");
    }
    chest.components.visual.assetId = "hero-sprite";

    const frame = createRenderFrame(
      result.document,
      createRuntimeState(result.document),
    );

    expect(frame.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "render-test-chest",
          type: "asset",
          assetId: "treasure-chest-closed",
        }),
      ]),
    );
  });

  it("reads visible pixels from filtered RGBA PNG scanlines", () => {
    const tempDir = mkdtempSync(join(tmpdir(), "fms-png-"));
    const filePath = join(tempDir, "filtered.png");

    try {
      writeFileSync(filePath, createFilteredRgbaPng());

      expect(readPngStats(filePath)).toEqual({
        width: 2,
        height: 1,
        hasNonTransparentPixel: true,
      });
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });
});

const createFilteredRgbaPng = (): Buffer => {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(2, 0);
  ihdr.writeUInt32BE(1, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const scanline = Buffer.from([1, 255, 0, 0, 255, 1, 0, 0, 0]);

  return Buffer.concat([
    signature,
    createPngChunk("IHDR", ihdr),
    createPngChunk("IDAT", deflateSync(scanline)),
    createPngChunk("IEND", Buffer.alloc(0)),
  ]);
};

const createPngChunk = (type: string, data: Buffer): Buffer => {
  const chunk = Buffer.alloc(12 + data.length);
  const typeBuffer = Buffer.from(type, "ascii");
  chunk.writeUInt32BE(data.length, 0);
  typeBuffer.copy(chunk, 4);
  data.copy(chunk, 8);
  chunk.writeUInt32BE(
    crc32(Buffer.concat([typeBuffer, data])),
    8 + data.length,
  );
  return chunk;
};

const crc32 = (buffer: Buffer): number => {
  let crc = 0xffffffff;

  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) {
      crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
    }
  }

  return (crc ^ 0xffffffff) >>> 0;
};

const readPngStats = (
  filePath: string,
): { width: number; height: number; hasNonTransparentPixel: boolean } => {
  const buffer = readFileSync(filePath);
  const signature = buffer.subarray(0, 8);
  expect([...signature]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);

  let offset = 8;
  let width = 0;
  let height = 0;
  let colorType = -1;
  const idatChunks: Buffer[] = [];

  while (offset < buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.subarray(offset + 4, offset + 8).toString("ascii");
    const data = buffer.subarray(offset + 8, offset + 8 + length);
    offset += 12 + length;

    if (type === "IHDR") {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      colorType = data[9];
    }
    if (type === "IDAT") {
      idatChunks.push(data);
    }
    if (type === "IEND") {
      break;
    }
  }

  expect(colorType).toBe(6);
  const rgba = inflateSync(Buffer.concat(idatChunks));
  const rowLength = 1 + width * 4;
  const bytesPerPixel = 4;
  let previousRow: Buffer<ArrayBufferLike> = Buffer.alloc(
    width * bytesPerPixel,
  );
  let hasNonTransparentPixel = false;

  for (let y = 0; y < height; y++) {
    const rowStart = y * rowLength;
    const filterType = rgba[rowStart];
    const row = decodePngScanline(
      filterType,
      rgba.subarray(rowStart + 1, rowStart + rowLength),
      previousRow,
      bytesPerPixel,
    );

    for (let x = 0; x < width; x++) {
      const alpha = row[x * 4 + 3];
      if (alpha > 0) {
        hasNonTransparentPixel = true;
      }
    }
    previousRow = row;
  }

  return { width, height, hasNonTransparentPixel };
};

const decodePngScanline = (
  filterType: number,
  filtered: Buffer<ArrayBufferLike>,
  previousRow: Buffer<ArrayBufferLike>,
  bytesPerPixel: number,
): Buffer<ArrayBufferLike> => {
  const row = Buffer.alloc(filtered.length);

  for (let i = 0; i < filtered.length; i++) {
    const left = i >= bytesPerPixel ? row[i - bytesPerPixel] : 0;
    const up = previousRow[i] ?? 0;
    const upLeft =
      i >= bytesPerPixel ? (previousRow[i - bytesPerPixel] ?? 0) : 0;
    const value = filtered[i];

    if (filterType === 0) {
      row[i] = value;
      continue;
    }
    if (filterType === 1) {
      row[i] = (value + left) & 0xff;
      continue;
    }
    if (filterType === 2) {
      row[i] = (value + up) & 0xff;
      continue;
    }
    if (filterType === 3) {
      row[i] = (value + Math.floor((left + up) / 2)) & 0xff;
      continue;
    }
    if (filterType === 4) {
      row[i] = (value + paethPredictor(left, up, upLeft)) & 0xff;
      continue;
    }

    throw new Error(`Unsupported PNG filter type: ${filterType}`);
  }

  return row;
};

const paethPredictor = (left: number, up: number, upLeft: number): number => {
  const estimate = left + up - upLeft;
  const leftDistance = Math.abs(estimate - left);
  const upDistance = Math.abs(estimate - up);
  const upLeftDistance = Math.abs(estimate - upLeft);

  if (leftDistance <= upDistance && leftDistance <= upLeftDistance) {
    return left;
  }
  if (upDistance <= upLeftDistance) {
    return up;
  }
  return upLeft;
};

const relativeLuminance = (hexColor: string): number => {
  const [red, green, blue] = parseHexColor(hexColor).map((channel) => {
    const scaled = channel / 255;
    return scaled <= 0.03928
      ? scaled / 12.92
      : ((scaled + 0.055) / 1.055) ** 2.4;
  });

  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};

const parseHexColor = (hexColor: string): [number, number, number] => {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hexColor);
  if (!match) {
    throw new Error(`Expected a hex color, received ${hexColor}.`);
  }

  return [
    Number.parseInt(match[1], 16),
    Number.parseInt(match[2], 16),
    Number.parseInt(match[3], 16),
  ];
};
