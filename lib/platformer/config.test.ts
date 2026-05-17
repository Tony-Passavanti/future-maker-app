import { afterEach, beforeEach, describe, expect, test } from "vitest";

import { isPlatformerConfig, normalizePlatformerConfig } from "./config";
import { DEFAULT_PLATFORMER_CONFIG } from "./defaultConfig";
import type {
  PlatformerConfig,
  PlatformerLevel,
  PlatformerRect,
} from "./types";

function configWith(
  patch: (config: PlatformerConfig) => PlatformerConfig,
): PlatformerConfig {
  return patch(structuredClone(DEFAULT_PLATFORMER_CONFIG));
}

const originalSupabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

describe("isPlatformerConfig", () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "http://127.0.0.1:54321";
  });

  afterEach(() => {
    if (originalSupabaseUrl === undefined) {
      delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    } else {
      process.env.NEXT_PUBLIC_SUPABASE_URL = originalSupabaseUrl;
    }
  });

  test("accepts the default platformer config", () => {
    expect(isPlatformerConfig(DEFAULT_PLATFORMER_CONFIG)).toBe(true);
  });

  test("normalizes valid config by stripping unknown keys", () => {
    const config = structuredClone(
      DEFAULT_PLATFORMER_CONFIG,
    ) as PlatformerConfig & {
      extra?: unknown;
    };
    config.extra = { giant: "x".repeat(100_000) };
    (config.levels[0] as PlatformerLevel & { extra?: unknown }).extra =
      "ignored";
    (
      config.levels[0].platforms[0] as PlatformerRect & { extra?: unknown }
    ).extra = "ignored";

    const normalized = normalizePlatformerConfig(config);

    expect(normalized).toEqual(DEFAULT_PLATFORMER_CONFIG);
  });

  test("accepts a public character sprite URL", () => {
    const config = configWith((current) => ({
      ...current,
      character: {
        ...current.character,
        spriteUrl:
          "http://127.0.0.1:54321/storage/v1/object/public/game-assets/child/project/sprite.svg",
      },
    }));

    expect(normalizePlatformerConfig(config)?.character.spriteUrl).toContain(
      "/storage/v1/object/public/game-assets/",
    );
  });

  test("accepts bounded starting lives", () => {
    const config = configWith((current) => ({
      ...current,
      rules: { startingLives: 5 },
    }));

    expect(normalizePlatformerConfig(config)?.rules.startingLives).toBe(5);
  });

  test.each([
    [
      "oversized world",
      configWith((config) => ({
        ...config,
        world: { ...config.world, width: 1921 },
      })),
    ],
    [
      "arbitrary CSS color",
      configWith((config) => ({
        ...config,
        character: { ...config.character, color: "url(https://example.com)" },
      })),
    ],
    [
      "empty character name",
      configWith((config) => ({
        ...config,
        character: { ...config.character, name: "" },
      })),
    ],
    [
      "too many levels",
      configWith((config) => ({
        ...config,
        levels: Array.from({ length: 51 }, (_, index) => ({
          ...config.levels[0],
          id: `level-${index}`,
        })),
      })),
    ],
    [
      "negative platform size",
      configWith((config) => ({
        ...config,
        levels: [
          {
            ...config.levels[0],
            platforms: [{ ...config.levels[0].platforms[0], width: -1 }],
          },
        ],
      })),
    ],
    [
      "data URL character sprite",
      configWith((config) => ({
        ...config,
        character: {
          ...config.character,
          spriteUrl: "data:image/svg+xml;base64,PHN2Zy8+",
        },
      })),
    ],
    [
      "external character sprite URL with matching storage path",
      configWith((config) => ({
        ...config,
        character: {
          ...config.character,
          spriteUrl:
            "https://example.com/storage/v1/object/public/game-assets/project/sprite.png",
        },
      })),
    ],
    [
      "zero starting lives",
      configWith((config) => ({
        ...config,
        rules: { startingLives: 0 },
      })),
    ],
    [
      "too many starting lives",
      configWith((config) => ({
        ...config,
        rules: { startingLives: 10 },
      })),
    ],
  ])("rejects %s", (_name, config) => {
    expect(isPlatformerConfig(config)).toBe(false);
  });
});
