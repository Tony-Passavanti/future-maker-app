import { randomUUID } from "node:crypto";
import { loadEnvFile } from "node:process";

import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

try {
  loadEnvFile(".env.local");
} catch {
  // optional in CI
}

const password = "correct-horse-battery-staple";
const createGameRedirectTimeoutMs = 15_000;
const prohibitedSharedAssetProvenance =
  /\b(?:catalog|warehouse|shared asset|asset pack|pre-generated|stock art|reused asset|existing asset|art library)\b|found in our collection/i;
const prohibitedFreshArtClaim =
  /\b(?:drawn|generated|brand new|unique)\b|made just for (?:you|the child)/i;

function adminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

async function signUpAndOnboard(
  page: import("@playwright/test").Page,
  email: string,
  birthYear = "2014",
) {
  await page.goto("/signup");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: /sign up/i }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  await page.getByLabel(/child.s display name/i).fill("Ada");
  await page.getByLabel(/birth year/i).selectOption(birthYear);
  await page.getByRole("button", { name: /continue/i }).click();
  await expect(page).toHaveURL(/\/my-account$/, { timeout: 15_000 });
}

async function loadCurrentGameDocument(projectId: string) {
  const admin = adminClient();
  const { data: documentRoot } = await admin
    .from("game_documents")
    .select("current_version_id")
    .eq("project_id", projectId)
    .single();
  const { data: version } = await admin
    .from("game_document_versions")
    .select("document")
    .eq("id", documentRoot!.current_version_id)
    .single();

  return version?.document as {
    title?: string;
    metadata?: { template?: string };
    assets?: Array<{
      id?: string;
      source?: {
        type?: string;
        catalogAssetId?: string;
        packId?: string;
        role?: string;
        styleContract?: string;
      };
    }>;
    systems?: Array<{
      id?: string;
      mode?: string;
      presentation?: Record<string, string>;
      difficulty?: {
        preset?: string;
        speedMultiplier?: number;
        spawnRateMultiplier?: number;
      };
      hazards?: {
        types?: Array<{ id?: string; label?: string }>;
        tuning?: {
          maxConcurrent?: number;
          frequencyMultiplier?: number;
          globalSpeedMultiplier?: number;
          movementVariety?: string;
          types?: Record<
            string,
            { speedMultiplier?: number; motionProfiles?: string[] }
          >;
        };
      };
    }>;
    inventory?: {
      items?: Array<{ id?: string; name?: string; assetId?: string }>;
    };
    scenes?: Array<{
      id?: string;
      name?: string;
      themeId?: string;
      world?: {
        backgroundColor?: string;
      };
      terrain?: {
        rows?: string[];
      };
      entities?: Array<{
        id?: string;
        name?: string;
        kind?: string;
        components?: {
          arcadeObject?: { role?: string };
          dialogue?: { lines?: string[] };
          interaction?: { action?: string; prompt?: string };
          inventoryPickup?: { itemId?: string };
          goal?: {
            requiredItemId?: string;
            lockedPrompt?: string;
            successPrompt?: string;
          };
          playerControl?: { speed?: number };
          visual?: {
            mode?: string;
            assetId?: string;
            animation?: string;
            opacity?: number;
          };
        };
      }>;
    }>;
  };
}

async function loadProjectPersistenceCounts(projectId: string) {
  const admin = adminClient();
  const { data: documentRoot, error: documentRootError } = await admin
    .from("game_documents")
    .select("id")
    .eq("project_id", projectId)
    .single();
  if (documentRootError) {
    throw documentRootError;
  }
  const [versions, imageRequests, previews] = await Promise.all([
    admin
      .from("game_document_versions")
      .select("id", { count: "exact", head: true })
      .eq("game_document_id", documentRoot.id),
    admin
      .from("image_generation_requests")
      .select("id", { count: "exact", head: true })
      .eq("project_id", projectId),
    admin.storage.from("image-previews").list(`previews/${projectId}`),
  ]);

  if (versions.error) {
    throw versions.error;
  }
  if (imageRequests.error) {
    throw imageRequests.error;
  }

  if (previews.error) {
    throw previews.error;
  }

  return {
    versionCount: versions.count ?? 0,
    imageRequestCount: imageRequests.count ?? 0,
    previewObjectCount: previews.data.length,
  };
}

function activeArcadeAssetSources(
  document: Awaited<ReturnType<typeof loadCurrentGameDocument>>,
) {
  const assetsById = new Map(
    (document.assets ?? []).map((asset) => [asset.id, asset]),
  );
  const arcadeSystem = document.systems?.find(
    (system) => system.id === "arcade-loop",
  );
  const entityAssetIds = (document.scenes ?? []).flatMap((scene) =>
    (scene.entities ?? []).flatMap((entity) => {
      const assetId = entity.components?.visual?.assetId;
      const asset = assetId ? assetsById.get(assetId) : undefined;
      const isActiveArcadeVisual =
        entity.components?.playerControl !== undefined ||
        entity.components?.arcadeObject !== undefined ||
        asset?.source?.role === "background";
      return assetId && isActiveArcadeVisual ? [assetId] : [];
    }),
  );
  const presentationAssetIds = Object.values(arcadeSystem?.presentation ?? {});

  return [...new Set([...entityAssetIds, ...presentationAssetIds])].map(
    (assetId) => ({ assetId, source: assetsById.get(assetId)?.source }),
  );
}

async function loadProjectsForEmail(email: string) {
  const admin = adminClient();
  const { data: account } = await admin
    .from("accounts")
    .select("id")
    .eq("email", email)
    .single();
  const { data: child } = await admin
    .from("child_profiles")
    .select("id")
    .eq("account_id", account!.id)
    .single();
  const { data: pseudo } = await admin
    .from("user_pseudonyms")
    .select("pseudonym_id")
    .eq("child_profile_id", child!.id)
    .single();
  const { data: rows } = await admin
    .from("projects")
    .select("id, name, genre, template_id")
    .eq("pseudonym_id", pseudo!.pseudonym_id)
    .order("name");

  return rows ?? [];
}

async function createStarterGameFromModal(
  dialog: import("@playwright/test").Locator,
  {
    gameName,
    prompt,
  }: {
    gameName: string;
    prompt: string;
  },
) {
  await dialog.getByLabel(/starter idea/i).fill(prompt);
  await dialog.getByRole("button", { name: /see plan/i }).click();
  await expect(
    dialog.getByRole("heading", { name: /here.s the plan/i }),
  ).toBeVisible({ timeout: 15_000 });
  await dialog.getByLabel(/game name/i).fill(gameName);
  await dialog.getByRole("button", { name: /make it/i }).click();
}

test("New Game modal shows a plan card before creating supported starter games", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const email = `e4-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await expect(page.getByText("Ready to make your first game?")).toBeVisible();

  await page.getByRole("button", { name: /new game/i }).click();
  const dialog = page.getByRole("dialog", { name: /start a new game/i });
  await expect(dialog).toBeVisible();

  await dialog
    .getByLabel(/starter idea/i)
    .fill("catch falling stars and avoid rocks");
  await dialog.getByRole("button", { name: /see plan/i }).click();

  await expect(
    dialog.getByRole("heading", { name: /here.s the plan/i }),
  ).toBeVisible();
  await expect(
    dialog.getByText(
      "I can make this as a small arcade game with score, lives, and retry.",
    ),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/my-games$/);
  await expect.poll(async () => loadProjectsForEmail(email)).toEqual([]);

  const gameName = dialog.getByLabel(/game name/i);
  await expect(gameName).toBeVisible();
  await expect(gameName).toHaveValue("Star Catcher Arcade");
  await gameName.fill("Star Dash");
  await dialog.getByRole("button", { name: /change my idea/i }).click();
  await expect(dialog.getByLabel(/starter idea/i)).toHaveValue(
    "catch falling stars and avoid rocks",
  );
  await expect.poll(async () => loadProjectsForEmail(email)).toEqual([]);

  await dialog
    .getByLabel(/starter idea/i)
    .fill("catch falling stars and avoid rocks");
  await dialog.getByRole("button", { name: /see plan/i }).click();
  await dialog.getByLabel(/game name/i).fill("Star Dash");
  await dialog.getByRole("button", { name: /make it/i }).click();

  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/, {
    timeout: createGameRedirectTimeoutMs,
  });
  await page.goto("/my-games");
  await expect(
    page.locator("[data-slot='card-title']").getByText("Star Dash"),
  ).toBeVisible();
});

test("New Game modal creates a fake-planner interpreted starter game", async ({
  page,
}) => {
  const email = `e4-ai-planner-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  const dialog = page.getByRole("dialog", { name: /start a new game/i });
  await expect(dialog).toBeVisible();

  await dialog
    .getByLabel(/starter idea/i)
    .fill("a game where a robot dog rescues lost socks in a laundry castle");
  await dialog.getByRole("button", { name: /see plan/i }).click();

  await expect(dialog.getByText("AI interpretation")).toBeVisible();
  await expect(
    dialog.getByText(
      "I can make this as a small top-down rescue adventure in a laundry castle.",
    ),
  ).toBeVisible();
  await expect(dialog.getByLabel(/game name/i)).toHaveValue(
    "Laundry Castle Rescue",
  );
  await expect.poll(async () => loadProjectsForEmail(email)).toEqual([]);

  await dialog.getByLabel(/game name/i).fill("Sock Rescue");
  await dialog.getByRole("button", { name: /make it/i }).click();

  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/, {
    timeout: createGameRedirectTimeoutMs,
  });
  const projectId = page.url().split("/").at(-1)!;
  await page.goto("/my-games");
  await expect(
    page.locator("[data-slot='card-title']").getByText("Sock Rescue"),
  ).toBeVisible();

  const document = await loadCurrentGameDocument(projectId);
  expect(document).toEqual(
    expect.objectContaining({
      title: "Sock Rescue",
      metadata: expect.objectContaining({
        template: "pixi-top-down-adventure",
      }),
    }),
  );
  expect(document.scenes?.[0]).toEqual(
    expect.objectContaining({
      name: "Laundry Castle",
      themeId: "laundry-castle",
      world: expect.objectContaining({
        backgroundColor: "#efe7ff",
      }),
    }),
  );
  expect(document.inventory?.items).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ id: "quest-token", name: "Lost Socks" }),
    ]),
  );
  expect(document.scenes?.[0]?.entities).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ id: "player", name: "Robot Dog" }),
      expect.objectContaining({ id: "helper-npc", name: "Laundry Helper" }),
      expect.objectContaining({ id: "quest-item", name: "Lost Socks" }),
    ]),
  );
});

test("New Game preview and confirm render the semantic snowy dodge/collect set", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const email = `semantic-snowy-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  const dialog = page.getByRole("dialog", { name: /start a new game/i });
  await dialog
    .getByLabel(/starter idea/i)
    .fill(
      "Make a snowy mountain game where a sled courier collects lantern tokens and dodges snow clumps.",
    );
  await dialog.getByRole("button", { name: /see plan/i }).click();

  await expect(dialog.getByText("AI interpretation")).toBeVisible();
  await expect(
    dialog.getByText(
      "Guide a sled courier through snowy mountains, collect lanterns, and dodge snow clumps.",
    ),
  ).toBeVisible();
  await expect(dialog.getByLabel(/game name/i)).toHaveValue("Lantern Sled Run");

  await dialog.getByRole("button", { name: /make it/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/, {
    timeout: 45_000,
  });
  await expect(
    page.getByTestId("game-engine-canvas-host").locator("canvas"),
  ).toBeVisible();

  const projectId = page.url().split("/").at(-1)!;
  const document = await loadCurrentGameDocument(projectId);
  const assetsById = new Map(
    (document.assets ?? []).map((asset) => [asset.id, asset]),
  );
  const entities = document.scenes?.[0]?.entities ?? [];
  const catalogIdForEntity = (entityId: string) => {
    const assetId = entities.find((entity) => entity.id === entityId)
      ?.components?.visual?.assetId;
    return assetId
      ? assetsById.get(assetId)?.source?.catalogAssetId
      : undefined;
  };
  expect({
    environment: catalogIdForEntity("arcade-background"),
    player: catalogIdForEntity("player"),
    collectible: catalogIdForEntity("falling-crystal"),
    hazard: catalogIdForEntity("falling-hazard"),
  }).toEqual({
    environment: "snowy-summit-courier-summit-trail-01",
    player: "snowy-summit-courier-sled-courier-01",
    collectible: "snowy-summit-courier-lantern-token-01",
    hazard: "snowy-summit-courier-snow-clump-01",
  });
});

test("New Game preview and confirm render the semantic soft-shooter set", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const email = `semantic-soft-shooter-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  const dialog = page.getByRole("dialog", { name: /start a new game/i });
  await dialog
    .getByLabel(/starter idea/i)
    .fill(
      "Make a moonlight music game where a star drum catcher sends sound waves toward sleepy clouds.",
    );
  await dialog.getByRole("button", { name: /see plan/i }).click();

  await expect(dialog.getByText("AI interpretation")).toBeVisible();
  await expect(
    dialog.getByText(
      "Guide a star drum catcher and launch sound waves at sleepy clouds.",
    ),
  ).toBeVisible();
  await expect(dialog.getByLabel(/game name/i)).toHaveValue(
    "Moonlight Sound Patrol",
  );

  await dialog.getByRole("button", { name: /make it/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/, {
    timeout: 45_000,
  });
  await expect(
    page.getByTestId("game-engine-canvas-host").locator("canvas"),
  ).toBeVisible();

  const projectId = page.url().split("/").at(-1)!;
  const document = await loadCurrentGameDocument(projectId);
  const assetsById = new Map(
    (document.assets ?? []).map((asset) => [asset.id, asset]),
  );
  const entities = document.scenes?.[0]?.entities ?? [];
  const catalogIdForEntity = (entityId: string) => {
    const assetId = entities.find((entity) => entity.id === entityId)
      ?.components?.visual?.assetId;
    return assetId
      ? assetsById.get(assetId)?.source?.catalogAssetId
      : undefined;
  };
  expect(document.metadata?.template).toBe("pixi-soft-shooter-arcade");
  expect(
    document.systems?.find((system) => system.id === "arcade-loop")?.mode,
  ).toBe("soft-shooter");
  expect(
    entities.find((entity) => entity.id === "incoming-asteroid")?.name,
  ).toBe("sleepy cloud");
  expect(entities.find((entity) => entity.id === "sparkle-shot")?.name).toBe(
    "sound wave",
  );
  expect({
    environment: catalogIdForEntity("arcade-background"),
    player: catalogIdForEntity("player"),
    projectile: catalogIdForEntity("sparkle-shot"),
    target: catalogIdForEntity("incoming-asteroid"),
  }).toEqual({
    environment: "moonlight-music-festival-moonlit-festival-01",
    player: "moonlight-music-festival-star-drum-catcher-01",
    projectile: "moonlight-music-festival-sound-wave-01",
    target: "moonlight-music-festival-sleepy-cloud-01",
  });
});

test("creates representative semantic adventure, maze, puzzle, and customization games", async ({
  page,
}) => {
  test.setTimeout(240_000);
  const email = `semantic-remaining-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  const cases = [
    {
      prompt:
        "Make a coral reef adventure where a diver follows a friendly guide, finds a pearl shell, and brings it to a tide door.",
      gameName: "Coral Cove Rescue",
      templateId: "pixi-top-down-adventure",
      expectedAssets: {
        player: "coral-cove-diver-01",
        "helper-npc": "coral-cove-guide-01",
        "quest-item": "pearl-shell-01",
        "story-goal": "tide-door-01",
      },
    },
    {
      prompt:
        "Build a bakery maze where a mixing bowl gathers berry tarts while avoiding burnt toast patrols.",
      gameName: "Bakery Treat Maze",
      templateId: "pixi-maze-dot-collector",
      expectedAssets: {
        "arcade-background": "bakery-parade-warm-bakery-lane-01",
        player: "bakery-parade-mixing-bowl-catcher-01",
        "dot-pellet-a": "bakery-parade-berry-tart-01",
        "patrol-hazard": "bakery-parade-burnt-toast-01",
      },
    },
    {
      prompt:
        "Solve this coral cove puzzle where a reef diver finds a pearl shell key and opens a tide door.",
      gameName: "Pearl Tide Door",
      templateId: "pixi-key-door-story-puzzle",
      expectedAssets: {
        player: "coral-cove-diver-01",
        "key-pickup": "pearl-shell-01",
        "locked-gate": "tide-door-01",
      },
    },
    {
      prompt:
        "Make a coral room where a reef diver decorates the space with glowing coral lanterns.",
      gameName: "Coral Lantern Room",
      templateId: "pixi-customization-room",
      expectedAssets: {
        player: "coral-cove-diver-01",
        "starter-mushroom-decoration": "coral-lantern-01",
      },
    },
  ] as const;

  for (const semanticCase of cases) {
    await page.goto("/my-games");
    await page.getByRole("button", { name: /new game/i }).click();
    const dialog = page.getByRole("dialog", { name: /start a new game/i });
    await dialog.getByLabel(/starter idea/i).fill(semanticCase.prompt);
    await dialog.getByRole("button", { name: /see plan/i }).click();
    await expect(dialog.getByText("AI interpretation")).toBeVisible();
    await expect(dialog.getByLabel(/game name/i)).toHaveValue(
      semanticCase.gameName,
    );
    await dialog.getByRole("button", { name: /make it/i }).click();
    await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/, {
      timeout: 45_000,
    });
    await expect(
      page.getByTestId("game-engine-canvas-host").locator("canvas"),
    ).toBeVisible();

    const projectId = page.url().split("/").at(-1)!;
    const document = await loadCurrentGameDocument(projectId);
    expect(document.metadata?.template).toBe(semanticCase.templateId);
    const assetsById = new Map(
      (document.assets ?? []).map((asset) => [asset.id, asset]),
    );
    const entities = document.scenes?.flatMap((scene) => scene.entities ?? []);
    const catalogIdForEntity = (entityId: string) => {
      const assetId = entities?.find((entity) => entity.id === entityId)
        ?.components?.visual?.assetId;
      return assetId
        ? assetsById.get(assetId)?.source?.catalogAssetId
        : undefined;
    };
    expect(
      Object.fromEntries(
        Object.keys(semanticCase.expectedAssets).map((entityId) => [
          entityId,
          catalogIdForEntity(entityId),
        ]),
      ),
    ).toEqual(semanticCase.expectedAssets);

    if (semanticCase.templateId === "pixi-key-door-story-puzzle") {
      const gate = entities?.find((entity) => entity.id === "locked-gate");
      expect(gate?.components?.goal).toMatchObject({
        lockedPrompt: "The Tide Door needs the Pearl Shell.",
        successPrompt: "You opened the Tide Door.",
      });
    }
    if (semanticCase.templateId === "pixi-customization-room") {
      const guide = entities?.find(
        (entity) => entity.id === "customization-guide",
      );
      expect(guide?.components?.dialogue?.lines).toEqual([
        "Decorate the Coral Room with the Coral Lantern.",
      ]);
      expect(document.scenes?.[0]?.themeId).toBe("semantic-customization");
    }
  }
});

test("creates a default single-hazard catch avoid starter", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const email = `semantic-bakery-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  const dialog = page.getByRole("dialog", { name: /start a new game/i });
  await dialog
    .getByLabel(/starter idea/i)
    .fill(
      "Make a bakery game where a mixing bowl catches berry tarts and avoids burnt toast.",
    );
  await dialog.getByRole("button", { name: /see plan/i }).click();

  await expect(dialog.getByText("AI interpretation")).toBeVisible();
  await expect(
    dialog.getByText(
      "Guide a mixing bowl through a bakery, catch berry tarts, and avoid burnt toast.",
    ),
  ).toBeVisible();
  await expect(dialog.getByLabel(/game name/i)).toHaveValue("Berry Tart Catch");

  await dialog.getByRole("button", { name: /make it/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/, {
    timeout: 45_000,
  });
  const projectId = page.url().split("/").at(-1)!;
  const document = await loadCurrentGameDocument(projectId);
  const catalogIdForEntity = (entityId: string) => {
    const assetId = document.scenes
      ?.flatMap((scene) => scene.entities ?? [])
      .find((entity) => entity.id === entityId)?.components?.visual?.assetId;
    return document.assets?.find((asset) => asset.id === assetId)?.source
      ?.catalogAssetId;
  };

  expect(document.metadata?.template).toBe("pixi-catch-avoid-arcade");
  expect({
    environment: catalogIdForEntity("arcade-background"),
    player: catalogIdForEntity("player"),
    catchObject: catalogIdForEntity("falling-star"),
    hazard: catalogIdForEntity("falling-rock"),
  }).toEqual({
    environment: "bakery-parade-warm-bakery-lane-01",
    player: "bakery-parade-mixing-bowl-catcher-01",
    catchObject: "bakery-parade-berry-tart-01",
    hazard: "bakery-parade-burnt-toast-01",
  });
});

test("creates a default multi-hazard catch avoid starter", async ({ page }) => {
  test.setTimeout(90_000);
  const email = `semantic-bakery-multi-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  const dialog = page.getByRole("dialog", { name: /start a new game/i });
  await dialog
    .getByLabel(/starter idea/i)
    .fill(
      "Make a bakery game where a mixing bowl catches berry tarts and avoids burnt toast and flour puffs.",
    );
  await dialog.getByRole("button", { name: /see plan/i }).click();

  await expect(dialog.getByText("AI interpretation")).toBeVisible();
  await dialog.getByRole("button", { name: /make it/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/, { timeout: 45_000 });

  const projectId = page.url().split("/").at(-1)!;
  const document = await loadCurrentGameDocument(projectId);
  const arcadeLoop = (document.systems ?? []).find(
    (system) => system.id === "arcade-loop",
  );
  if (!arcadeLoop || arcadeLoop.id !== "arcade-loop") {
    throw new Error("Expected an arcade-loop system.");
  }
  const assetsById = new Map(
    document.assets?.map((asset) => [asset.id, asset]) ?? [],
  );
  const entities = (document.scenes ?? [])
    .flatMap((scene) => scene?.entities ?? [])
    .filter((entity) => entity !== undefined);
  const entitiesById = new Map(entities.map((entity) => [entity.id, entity]));
  const hazards = (
    arcadeLoop as {
      hazards?: {
        pool: Array<{ entityId: string; hazardTypeId: string }>;
        types: Array<{ id: string; label: string }>;
      };
    }
  ).hazards;
  const hazardCatalogIds = new Set(
    (hazards?.pool ?? []).flatMap((member) => {
      const assetId = entitiesById.get(member.entityId)?.components?.visual
        ?.assetId;
      const catalogId = assetId
        ? assetsById.get(assetId)?.source?.catalogAssetId
        : undefined;
      return catalogId ? [catalogId] : [];
    }),
  );

  expect(hazards?.types).toHaveLength(2);
  expect(hazards?.types.map((type) => type.label)).toEqual([
    "Burnt Toast",
    "Flour Puff",
  ]);
  expect(hazardCatalogIds).toEqual(
    new Set(["bakery-parade-burnt-toast-01", "bakery-parade-flour-puff-01"]),
  );
  for (const type of hazards?.types ?? []) {
    const memberNames = (hazards?.pool ?? [])
      .filter((member) => member.hazardTypeId === type.id)
      .map((member) => entitiesById.get(member.entityId)?.name);
    expect(new Set(memberNames)).toEqual(new Set([type.label]));
  }
});

test("creates a tuned multi-hazard starter while preserving authoritative age fit", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const email = `semantic-bakery-tuned-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  const dialog = page.getByRole("dialog", { name: /start a new game/i });
  await dialog
    .getByLabel(/starter idea/i)
    .fill(
      "Make a very hard bakery game where a mixing bowl catches berry tarts and avoids slow burnt toast, flour puffs, and fast weaving icy gusts, with three hazards at once, frequent spawns, and varied fast movement.",
    );
  await dialog.getByRole("button", { name: /see plan/i }).click();

  await expect(dialog.getByText("AI interpretation")).toBeVisible();
  await expect(dialog.getByText(/burnt toast/i)).toBeVisible();
  await expect(dialog.getByText(/flour puffs/i)).toBeVisible();
  await expect(dialog.getByText(/icy gusts/i)).toBeVisible();
  await dialog.getByRole("button", { name: /make it/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/, {
    timeout: createGameRedirectTimeoutMs,
  });

  const projectId = page.url().split("/").at(-1)!;
  const document = await loadCurrentGameDocument(projectId);
  const arcadeLoop = document.systems?.find(
    (system) => system.id === "arcade-loop",
  );
  expect(arcadeLoop?.difficulty).toEqual({
    preset: "very-hard",
    speedMultiplier: 1.5,
    spawnRateMultiplier: 1.5,
  });
  expect(arcadeLoop?.hazards?.tuning).toMatchObject({
    maxConcurrent: 3,
    frequencyMultiplier: 1.2,
    globalSpeedMultiplier: 1.2,
    movementVariety: "varied",
  });
  const typeIdsByLabel = new Map(
    (arcadeLoop?.hazards?.types ?? []).map((type) => [type.label, type.id]),
  );
  const burntToastTypeId = typeIdsByLabel.get("Burnt Toast");
  const icyGustTypeId = typeIdsByLabel.get("Icy Gust");
  expect(burntToastTypeId).toBeTruthy();
  expect(icyGustTypeId).toBeTruthy();
  expect(arcadeLoop?.hazards?.tuning?.types?.[burntToastTypeId!]).toEqual({
    speedMultiplier: 0.8,
  });
  expect(arcadeLoop?.hazards?.tuning?.types?.[icyGustTypeId!]).toEqual({
    speedMultiplier: 1.2,
    motionProfiles: ["weave"],
  });
});

test("keeps the young-age profile authoritative through tuned confirmation", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const email = `semantic-bakery-tuned-young-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email, String(new Date().getFullYear() - 6));

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  const dialog = page.getByRole("dialog", { name: /start a new game/i });
  await dialog
    .getByLabel(/starter idea/i)
    .fill(
      "Make a very hard bakery game where a mixing bowl catches berry tarts and avoids slow burnt toast, flour puffs, and fast weaving icy gusts, with three hazards at once, frequent spawns, and varied fast movement.",
    );
  await dialog.getByRole("button", { name: /see plan/i }).click();
  await expect(dialog.getByText("AI interpretation")).toBeVisible();
  await dialog.getByRole("button", { name: /make it/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/, {
    timeout: createGameRedirectTimeoutMs,
  });

  const projectId = page.url().split("/").at(-1)!;
  const document = await loadCurrentGameDocument(projectId);
  const arcadeLoop = document.systems?.find(
    (system) => system.id === "arcade-loop",
  );
  expect(arcadeLoop?.difficulty).toEqual({
    preset: "easy",
    speedMultiplier: 0.75,
    spawnRateMultiplier: 0.8,
  });
  expect(arcadeLoop?.hazards?.tuning).toEqual({
    maxConcurrent: 1,
    movementVariety: "straight-only",
  });
});

test("rejects a truncated four-hazard semantic plan without persistence", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const email = `semantic-bakery-four-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  const dialog = page.getByRole("dialog", { name: /start a new game/i });
  await dialog
    .getByLabel(/starter idea/i)
    .fill(
      "Make a bakery game where a mixing bowl catches berry tarts and avoids burnt toast, flour puffs, icy gusts, and hot pans.",
    );
  await dialog.getByRole("button", { name: /see plan/i }).click();

  await expect(
    dialog.getByText(
      "This game currently supports up to three different hazard types. Try choosing your favorite three.",
    ),
  ).toBeVisible();
  expect(await loadProjectsForEmail(email)).toEqual([]);
});

test("New Game modal creates named V1 projects", async ({ page }) => {
  const email = `e4-multi-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  let dialog = page.getByRole("dialog", { name: /start a new game/i });
  await createStarterGameFromModal(dialog, {
    gameName: "Teddy Rescue 1",
    prompt: "a fairy adventure where i save a lost teddy bear",
  });
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/, {
    timeout: createGameRedirectTimeoutMs,
  });

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  dialog = page.getByRole("dialog", { name: /start a new game/i });
  await createStarterGameFromModal(dialog, {
    gameName: "Teddy Rescue 2",
    prompt: "a fairy adventure where i save a lost teddy bear",
  });
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/, {
    timeout: createGameRedirectTimeoutMs,
  });

  await page.goto("/my-games");
  await expect(
    page.locator("[data-slot='card-title']").getByText("Teddy Rescue 1"),
  ).toBeVisible();
  await expect(
    page.locator("[data-slot='card-title']").getByText("Teddy Rescue 2"),
  ).toBeVisible();

  const rows = await loadProjectsForEmail(email);
  const admin = adminClient();
  const { data: documents } = await admin
    .from("game_documents")
    .select("project_id, current_version_id")
    .in(
      "project_id",
      rows.map((row) => row.id),
    );
  expect(rows).toEqual([
    {
      id: expect.any(String),
      name: "Teddy Rescue 1",
      genre: "top_down",
      template_id: "new-engine-v1",
    },
    {
      id: expect.any(String),
      name: "Teddy Rescue 2",
      genre: "top_down",
      template_id: "new-engine-v1",
    },
  ]);
  expect(documents).toHaveLength(2);
  expect(
    documents?.every((document) => document.current_version_id !== null),
  ).toBe(true);
});

test("New Game modal creates a bounded Pixi customization starter game", async ({
  page,
}) => {
  const email = `e6-customization-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  const dialog = page.getByRole("dialog", { name: /start a new game/i });
  await createStarterGameFromModal(dialog, {
    gameName: "Mushroom Makeover",
    prompt:
      "make a forest room where I decorate with mushrooms and choose a girl avatar",
  });

  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/, {
    timeout: createGameRedirectTimeoutMs,
  });
  const projectId = page.url().split("/").at(-1)!;
  await expect(page.getByTestId("game-engine-canvas-host")).toHaveAttribute(
    "data-scene-id",
    "customization-room",
  );

  const document = await loadCurrentGameDocument(projectId);
  expect(document.metadata?.template).toBe("pixi-customization-room");
  expect(document.assets).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        id: "girl-avatar-sprite",
        source: expect.objectContaining({
          type: "shared-warehouse",
          catalogAssetId: "girl-avatar-sprite",
          role: "player-character",
          styleContract: "pixi-top-down-adventure-v1",
        }),
      }),
      expect.objectContaining({
        id: "mushroom-cluster-01",
        source: expect.objectContaining({
          type: "shared-warehouse",
          catalogAssetId: "mushroom-cluster-01",
          role: "prop",
          styleContract: "pixi-top-down-adventure-v1",
        }),
      }),
    ]),
  );
  expect(document.scenes?.[0]?.entities).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        id: "player",
        kind: "player",
        components: expect.objectContaining({
          visual: {
            mode: "asset",
            assetId: "girl-avatar-sprite",
            animation: "idle-down",
            opacity: 1,
          },
        }),
      }),
      expect.objectContaining({
        id: "starter-mushroom-decoration",
        kind: "decoration",
        components: expect.objectContaining({
          visual: {
            mode: "asset",
            assetId: "mushroom-cluster-01",
            opacity: 1,
          },
        }),
      }),
    ]),
  );
});

test("New Game modal creates a Pixi arcade catch/avoid starter game", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1920, height: 900 });
  const email = `e4-arcade-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  const dialog = page.getByRole("dialog", { name: /start a new game/i });
  await createStarterGameFromModal(dialog, {
    gameName: "Star Catcher",
    prompt: "catch falling stars and avoid rocks",
  });

  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/, {
    timeout: createGameRedirectTimeoutMs,
  });
  const projectId = page.url().split("/").at(-1)!;
  const previewHost = page.getByTestId("game-engine-canvas-host");
  await expect(previewHost).toHaveAttribute("data-scene-id", "arcade-field");
  await expect(previewHost).toHaveAttribute("data-camera-x", "0");
  await expect(previewHost).toHaveAttribute("data-camera-y", "0");
  await expect(previewHost).toHaveAttribute("data-viewport-width", "640");
  await expect(previewHost).toHaveAttribute("data-viewport-height", "480");
  await expect(previewHost).toHaveAttribute("data-arcade-score", "0");
  await expect(previewHost).toHaveAttribute("data-arcade-lives", "3");
  await expect(page.getByText("Score 0")).toBeVisible();
  await expect(page.getByText("Lives 3")).toBeVisible();
  const previewBox = await page
    .getByLabel("Playable Pixi game preview")
    .boundingBox();
  const hostBox = await previewHost.boundingBox();
  expect(previewBox).not.toBeNull();
  expect(hostBox).not.toBeNull();
  expect(Math.abs(previewBox!.height - hostBox!.height)).toBeLessThanOrEqual(2);
  expect(Math.abs(previewBox!.width - hostBox!.width)).toBeLessThanOrEqual(2);
  expect(previewBox!.y + previewBox!.height).toBeLessThanOrEqual(
    page.viewportSize()!.height,
  );

  const document = await loadCurrentGameDocument(projectId);
  expect(document.metadata?.template).toBe("pixi-catch-avoid-arcade");
  expect(document.systems).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        id: "arcade-loop",
        mode: "catch-avoid",
      }),
    ]),
  );
});

test("creates and edits an arcade game with one coherent shared warehouse pack", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const assetWarnings: string[] = [];
  page.on("console", (message) => {
    if (
      message.type() === "warning" &&
      message.text().includes("Failed to load Pixi asset texture")
    ) {
      assetWarnings.push(message.text());
    }
  });
  const email = `shared-asset-journey-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  const dialog = page.getByRole("dialog", { name: /start a new game/i });
  await createStarterGameFromModal(dialog, {
    gameName: "Sky Harvest",
    prompt:
      "make a sky harvest game where a sun sail catcher gathers cloud pearls and avoids lightning seeds",
  });
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/, { timeout: 45_000 });
  const projectId = page.url().split("/").at(-1)!;
  const previewHost = page.getByTestId("game-engine-canvas-host");
  await expect(previewHost.locator("canvas")).toBeVisible();

  const createdDocument = await loadCurrentGameDocument(projectId);
  const createdSources = activeArcadeAssetSources(createdDocument);
  expect(createdSources).toHaveLength(8);
  expect(
    createdSources.every(({ source }) => source?.type === "shared-warehouse"),
  ).toBe(true);
  expect(new Set(createdSources.map(({ source }) => source?.packId))).toEqual(
    new Set(["sky-harvest-arcade-pack"]),
  );
  expect(new Set(createdSources.map(({ source }) => source?.role))).toEqual(
    new Set([
      "arcade-player-object",
      "collectible",
      "hazard",
      "background",
      "effect",
      "ui-icon",
    ]),
  );
  const beforeEdit = await loadProjectPersistenceCounts(projectId);
  expect(beforeEdit.imageRequestCount).toBe(0);
  expect(beforeEdit.previewObjectCount).toBe(0);

  const chatty = page.getByTestId("editor-chatty-pane");
  await chatty
    .getByLabel("Message Chatty")
    .fill("Make it a rooftop recycling game");
  await chatty.getByRole("button", { name: "Send" }).click();
  await expect(
    chatty.getByText("I gave your game a rooftop look.", { exact: true }),
  ).toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId("arcade-score-icon")).toBeVisible();
  await expect(page.getByTestId("arcade-lives-icon")).toBeVisible();

  const editedDocument = await loadCurrentGameDocument(projectId);
  const editedSources = activeArcadeAssetSources(editedDocument);
  const editedThemeSources = editedSources.filter(
    ({ source }) => source?.role !== "arcade-player-object",
  );
  expect(editedThemeSources).toHaveLength(7);
  expect(
    new Set(editedThemeSources.map(({ source }) => source?.packId)),
  ).toEqual(new Set(["rooftop-sort-arcade-pack"]));
  const afterEdit = await loadProjectPersistenceCounts(projectId);
  expect(afterEdit).toEqual({
    versionCount: beforeEdit.versionCount + 1,
    imageRequestCount: 0,
    previewObjectCount: 0,
  });

  await page.reload();
  await expect(previewHost).toHaveAttribute("data-arcade-score", "0");
  await expect(page.getByTestId("arcade-score-icon")).toBeVisible();
  await expect(page.getByTestId("arcade-lives-icon")).toBeVisible();
  expect(
    activeArcadeAssetSources(await loadCurrentGameDocument(projectId)),
  ).toEqual(editedSources);
  expect(assetWarnings).toEqual([]);
});

test("presents warehouse-backed creation as one custom game without exposing provenance", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const email = `shared-asset-language-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  const dialog = page.getByRole("dialog", { name: /start a new game/i });
  await dialog
    .getByLabel(/starter idea/i)
    .fill("catch falling stars and avoid rocks");
  await dialog.getByRole("button", { name: /see plan/i }).click();
  await expect(
    dialog.getByRole("heading", { name: /here.s the plan/i }),
  ).toBeVisible({ timeout: 15_000 });
  const planText = await dialog.innerText();
  expect(planText).toMatch(/arcade|stars|rocks/i);
  expect(planText).not.toMatch(prohibitedSharedAssetProvenance);
  expect(planText).not.toMatch(prohibitedFreshArtClaim);

  await dialog.getByLabel(/game name/i).fill("Star Catcher");
  await dialog.getByRole("button", { name: /make it/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/, { timeout: 45_000 });
  const projectId = page.url().split("/").at(-1)!;
  const chatty = page.getByTestId("editor-chatty-pane");
  await chatty
    .getByLabel("Message Chatty")
    .fill("Make it a rooftop recycling game");
  await chatty.getByRole("button", { name: "Send" }).click();
  await expect(
    chatty.getByText("I gave your game a rooftop look.", { exact: true }),
  ).toBeVisible({ timeout: 15_000 });
  await expect
    .poll(
      async () => (await loadProjectPersistenceCounts(projectId)).versionCount,
    )
    .toBe(2);
  const historyButton = page.getByRole("button", { name: "History" });
  await expect(historyButton).toHaveAttribute("aria-expanded", "true");
  await expect(
    page.getByRole("region", { name: "Version history" }),
  ).toContainText("Version 2");

  const childFacingText = await page.locator("body").innerText();
  expect(childFacingText).toMatch(/rooftop/i);
  expect(childFacingText).not.toMatch(prohibitedSharedAssetProvenance);
  expect(childFacingText).not.toMatch(prohibitedFreshArtClaim);
  await expect(
    page.getByRole("heading", { name: "Generated image preview" }),
  ).toHaveCount(0);
});

test("New Game modal creates a Pixi soft-shooter arcade starter game", async ({
  page,
}) => {
  const email = `e4-soft-shooter-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  const dialog = page.getByRole("dialog", { name: /start a new game/i });
  await createStarterGameFromModal(dialog, {
    gameName: "Bubble Patrol",
    prompt:
      "make a space ship game where i shoot bubbles at asteroids and save moons",
  });

  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/, {
    timeout: createGameRedirectTimeoutMs,
  });
  const projectId = page.url().split("/").at(-1)!;
  const previewHost = page.getByTestId("game-engine-canvas-host");
  await expect(previewHost).toHaveAttribute(
    "data-scene-id",
    "soft-shooter-field",
  );
  await expect(previewHost).toHaveAttribute("data-camera-x", "0");
  await expect(previewHost).toHaveAttribute("data-camera-y", "0");
  await expect(previewHost).toHaveAttribute("data-viewport-width", "640");
  await expect(previewHost).toHaveAttribute("data-viewport-height", "480");
  await expect(previewHost).toHaveAttribute("data-arcade-score", "0");
  await expect(previewHost).toHaveAttribute("data-arcade-lives", "3");
  await expect(page.getByText("Score 0")).toBeVisible();
  await expect(page.getByText("Lives 3")).toBeVisible();

  const document = await loadCurrentGameDocument(projectId);
  expect(document.metadata?.template).toBe("pixi-soft-shooter-arcade");
  expect(document.systems).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        id: "arcade-loop",
        mode: "soft-shooter",
      }),
    ]),
  );
  expect(document.scenes?.[0]?.entities).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        id: "sparkle-shot",
        components: expect.objectContaining({
          projectileMotion: expect.objectContaining({
            speedY: -340,
            cooldownMs: 350,
            targetRole: "avoid",
          }),
        }),
      }),
      expect.objectContaining({
        id: "incoming-asteroid",
        kind: "hazard",
        components: expect.objectContaining({
          arcadeObject: expect.objectContaining({
            role: "avoid",
            scoreDelta: 10,
            lifeDelta: -1,
          }),
          spawner: expect.objectContaining({
            objectRole: "avoid",
          }),
        }),
      }),
    ]),
  );
});

test("New Game modal creates a Pixi maze-dot arcade starter game", async ({
  page,
}) => {
  const email = `e4-maze-dot-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  const dialog = page.getByRole("dialog", { name: /start a new game/i });
  await createStarterGameFromModal(dialog, {
    gameName: "Tiny Dot Reef",
    prompt: "make a game where a fish swims and eats tiny dots",
  });

  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/, {
    timeout: createGameRedirectTimeoutMs,
  });
  const projectId = page.url().split("/").at(-1)!;
  const previewHost = page.getByTestId("game-engine-canvas-host");
  await expect(previewHost).toHaveAttribute("data-scene-id", "maze-dot-field");
  await expect(previewHost).toHaveAttribute("data-camera-x", "0");
  await expect(previewHost).toHaveAttribute("data-camera-y", "0");
  await expect(previewHost).toHaveAttribute("data-viewport-width", "640");
  await expect(previewHost).toHaveAttribute("data-viewport-height", "320");
  await expect(previewHost).toHaveAttribute("data-arcade-score", "0");
  await expect(previewHost).toHaveAttribute("data-arcade-lives", "3");
  await expect(page.getByText("Score 0")).toBeVisible();
  await expect(page.getByText("Lives 3")).toBeVisible();

  const document = await loadCurrentGameDocument(projectId);
  expect(document.metadata?.template).toBe("pixi-maze-dot-collector");
  expect(document.systems).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        id: "arcade-loop",
        mode: "maze-dot",
      }),
    ]),
  );
  expect(document.scenes?.[0]?.terrain?.rows).toEqual(
    expect.arrayContaining([
      "XXXXXXXXXX",
      "XPPXPPPPPX",
      "XPPPPPXPPX",
      "XPPXPPPPPX",
      "XXXXXXXXXX",
    ]),
  );
  expect(document.scenes?.[0]?.entities).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        id: "dot-pellet-a",
        kind: "collectible",
        components: expect.objectContaining({
          arcadeObject: expect.objectContaining({
            role: "catch",
            scoreDelta: 10,
          }),
        }),
      }),
      expect.objectContaining({
        id: "patrol-hazard",
        kind: "hazard",
        components: expect.objectContaining({
          patrolMotion: expect.objectContaining({
            axis: "horizontal",
            speed: 80,
          }),
          arcadeObject: expect.objectContaining({
            role: "avoid",
            lifeDelta: -1,
          }),
        }),
      }),
    ]),
  );
});

test("New Game modal creates a Pixi key-door story puzzle starter game", async ({
  page,
}) => {
  const email = `e5-keydoor-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  const dialog = page.getByRole("dialog", { name: /start a new game/i });
  await createStarterGameFromModal(dialog, {
    gameName: "Garden Key",
    prompt: "make a game where I find a key to unlock a door",
  });

  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/, {
    timeout: createGameRedirectTimeoutMs,
  });
  const projectId = page.url().split("/").at(-1)!;
  await expect(page.getByTestId("game-engine-canvas-host")).toHaveAttribute(
    "data-scene-id",
    "key-door-starter",
  );

  const document = await loadCurrentGameDocument(projectId);
  expect(document.metadata?.template).toBe("pixi-key-door-story-puzzle");
  expect(document.inventory?.items).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        id: "quest-key",
        name: "Key",
        assetId: "gem-01",
      }),
    ]),
  );
  expect(document.scenes?.[0]?.entities).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        id: "key-pickup",
        kind: "item",
        components: expect.objectContaining({
          interaction: expect.objectContaining({ action: "collectItem" }),
          inventoryPickup: { itemId: "quest-key" },
        }),
      }),
      expect.objectContaining({
        id: "locked-gate",
        kind: "goal",
        components: expect.objectContaining({
          goal: expect.objectContaining({
            requiredItemId: "quest-key",
          }),
        }),
      }),
    ]),
  );
});
