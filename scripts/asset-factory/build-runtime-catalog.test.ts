import { describe, expect, it } from "vitest";

import { buildRuntimeCatalog } from "./build-runtime-catalog.mjs";

describe("buildRuntimeCatalog", () => {
  it("projects accepted player animation states into the bundled runtime shape", () => {
    const [entry] = buildRuntimeCatalog([
      {
        assetId: "test-player-01",
        packId: "test-pack",
        role: "arcade-player-object",
        styleContract: "pixi-overhead-arcade-v1",
        src: "/game-engine-assets/arcade/players/test-player-01/idle.png",
        output: { directory: "public/game-engine-assets/arcade/players/test-player-01", files: ["idle.png", "catch/1.png", "catch/2.png", "hit/1.png", "hit/2.png"] },
        defaultSize: { width: 72, height: 48 },
        defaultAnchor: { x: 0.5, y: 0.5 },
        tags: ["player"],
        aliases: ["test player"],
        animationContract: { kind: "arcade-profile", profile: "arcade-catcher", states: ["idle", "catch", "hit"], directions: ["none"], framesPerAnimation: { idle: 1, catch: 2, hit: 2 } },
        status: "accepted",
      },
    ]);

    expect(entry).toEqual(expect.objectContaining({ assetId: "test-player-01", status: "accepted" }));
    expect(entry.animations).toEqual([
      expect.objectContaining({ name: "idle", frames: ["/game-engine-assets/arcade/players/test-player-01/idle.png"] }),
      expect.objectContaining({ name: "catch", frames: ["/game-engine-assets/arcade/players/test-player-01/catch/1.png", "/game-engine-assets/arcade/players/test-player-01/catch/2.png"] }),
      expect.objectContaining({ name: "hit", frames: ["/game-engine-assets/arcade/players/test-player-01/hit/1.png", "/game-engine-assets/arcade/players/test-player-01/hit/2.png"] }),
    ]);
  });
});
