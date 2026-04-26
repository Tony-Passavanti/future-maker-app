import { describe, expect, test } from "vitest";

import { isPlatformerConfig, normalizePlatformerConfig } from "./config";
import { DEFAULT_PLATFORMER_CONFIG } from "./defaultConfig";
import type { PlatformerConfig, PlatformerLevel, PlatformerRect } from "./types";

function configWith(
  patch: (config: PlatformerConfig) => PlatformerConfig,
): PlatformerConfig {
  return patch(structuredClone(DEFAULT_PLATFORMER_CONFIG));
}

describe("isPlatformerConfig", () => {
  test("accepts the default platformer config", () => {
    expect(isPlatformerConfig(DEFAULT_PLATFORMER_CONFIG)).toBe(true);
  });

  test("normalizes valid config by stripping unknown keys", () => {
    const config = structuredClone(DEFAULT_PLATFORMER_CONFIG) as PlatformerConfig & {
      extra?: unknown;
    };
    config.extra = { giant: "x".repeat(100_000) };
    (
      config.levels[0] as PlatformerLevel & { extra?: unknown }
    ).extra = "ignored";
    (
      config.levels[0].platforms[0] as PlatformerRect & { extra?: unknown }
    ).extra = "ignored";

    const normalized = normalizePlatformerConfig(config);

    expect(normalized).toEqual(DEFAULT_PLATFORMER_CONFIG);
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
  ])("rejects %s", (_name, config) => {
    expect(isPlatformerConfig(config)).toBe(false);
  });
});
