import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { inflateSync } from "node:zlib";

import { expect, test } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { normalizeGameDocument } from "../../lib/game-engine/document";
import type { GameDocument } from "../../lib/game-engine/types";
import { buildStarterPromptCreationOutcome } from "../../lib/starter-prompts/starterGeneration";

try {
  loadEnvFile(".env.local");
} catch {
  // optional in CI
}

const password = "correct-horse-battery-staple";
const fixtureHazardAssets = {
  red: "public/game-engine-assets/arcade/hazards/bakery-parade-burnt-toast-01.png",
  green: "public/game-engine-assets/map/props/plants/mushroom-cluster-01.png",
  blue: "public/game-engine-assets/map/props/rocks/rock-small-01.png",
} as const;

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
) {
  await page.goto("/signup");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: /sign up/i }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  await page.getByLabel(/child.s display name/i).fill("Ada");
  await page.getByLabel(/birth year/i).selectOption("2014");
  await page.getByRole("button", { name: /continue/i }).click();
  await expect(page).toHaveURL(/\/my-account$/);
}

test("renders the Pixi starter preview", async ({ page }) => {
  const email = `pixi-preview-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  const dialog = page.getByRole("dialog", { name: /start a new game/i });
  await dialog
    .getByLabel(/starter idea/i)
    .fill("catch falling stars and avoid rocks");
  await dialog.getByRole("button", { name: /see plan/i }).click();
  await dialog.getByRole("button", { name: /make it/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/, { timeout: 45_000 });

  const preview = page.getByLabel("Playable Pixi game preview");
  const canvas = page.getByTestId("game-engine-canvas-host").locator("canvas");

  await expect(preview).toBeVisible();
  await expect(canvas).toBeVisible({ timeout: 15_000 });
  await expect
    .poll(() =>
      canvas.evaluate((node: HTMLCanvasElement) => ({
        height: node.height,
        width: node.width,
      })),
    )
    .toEqual({ height: 480, width: 640 });

  const screenshot = await canvas.screenshot();

  expect(hasOpaqueColorVariety(screenshot, 8)).toBe(true);
});

test("shows warned hazards entering from top left and right", async ({
  page,
}) => {
  test.setTimeout(45_000);
  const email = `pixi-hazard-entries-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  const admin = adminClient();
  const pseudonymId = await pseudonymForEmail(admin, email);
  const document = createHazardEntryFixture();
  const projectId = await createPixiProject(admin, pseudonymId, document);

  await page.goto(`/games/${projectId}`);
  await page.getByRole("button", { name: "Play", exact: true }).click();
  const playMode = page.getByTestId("pixi-full-screen-play-mode");
  await expect(playMode).toBeVisible();
  const canvas = playMode
    .getByTestId("game-engine-canvas-host")
    .locator("canvas");
  await expect(canvas).toBeVisible({ timeout: 15_000 });

  const baseline = decodePng(await canvas.screenshot());
  const observedEdges = new Set<string>();

  await expect
    .poll(
      async () => {
        const frame = decodePng(await canvas.screenshot());
        const changes = changedPixelsByEntryEdge(baseline, frame, 80);

        for (const [edge, changedPixels] of Object.entries(changes)) {
          if (changedPixels >= 24) {
            observedEdges.add(edge);
          }
        }

        return [...observedEdges].sort();
      },
      { timeout: 25_000, intervals: [100, 150, 250] },
    )
    .toEqual(["left", "right", "top"]);
});

test("runs three distinct hazard types across a five-member pool through warning collision and retry", async ({
  page,
}) => {
  test.setTimeout(45_000);
  const email = `pixi-pooled-hazards-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  const admin = adminClient();
  const pseudonymId = await pseudonymForEmail(admin, email);
  const document = createPooledHazardConcurrencyFixture();
  const arcadeSystem = document.systems.find(
    (system) => system.id === "arcade-loop",
  );
  expect(arcadeSystem?.hazards?.pool).toHaveLength(5);
  expect(arcadeSystem?.hazards?.types).toHaveLength(3);
  expect(hazardPoolVisualAssetIds(document)).toEqual([
    "bakery-parade-burnt-toast-01",
    "mushroom-cluster-01",
    "rock-small-01",
  ]);
  expect(hazardPoolEntityNames(document)).toEqual([
    "Burnt Toast",
    "Flour Puff",
    "Icy Gust",
  ]);
  const hazardFreeProjectId = await createPixiProject(
    admin,
    pseudonymId,
    createHazardFreeVisualFixture(document),
  );
  const projectId = await createPixiProject(admin, pseudonymId, document);
  const assetStatuses = new Map<string, number>();
  page.on("response", (response) => {
    for (const assetPath of Object.values(fixtureHazardAssets)) {
      if (response.url().endsWith(assetPath.slice("public".length))) {
        assetStatuses.set(assetPath, response.status());
      }
    }
  });

  await page.goto(`/games/${hazardFreeProjectId}`);
  await page.getByRole("button", { name: "Play", exact: true }).click();
  const baselineHost = page
    .getByTestId("pixi-full-screen-play-mode")
    .getByTestId("game-engine-canvas-host");
  const baselineCanvas = baselineHost.locator("canvas");
  await expect(baselineCanvas).toBeVisible({ timeout: 15_000 });
  await expect
    .poll(
      async () =>
        Number(await baselineHost.getAttribute("data-arcade-active-hazards")),
      { timeout: 10_000, intervals: [50, 100] },
    )
    .toBe(5);
  await page.waitForTimeout(600);
  await expect(baselineHost).toHaveAttribute("data-arcade-active-hazards", "5");
  const hazardFreeFrame = await baselineCanvas.screenshot();
  await page.goto(`/games/${projectId}`);
  await page.getByRole("button", { name: "Play", exact: true }).click();
  const playMode = page.getByTestId("pixi-full-screen-play-mode");
  await expect(playMode).toBeVisible();
  const host = playMode.getByTestId("game-engine-canvas-host");
  await expect(host.locator("canvas")).toBeVisible({ timeout: 15_000 });

  await expect
    .poll(
      async () =>
        Number(await host.getAttribute("data-arcade-warning-hazards")),
      {
        timeout: 10_000,
        intervals: [50, 100],
      },
    )
    .toBeGreaterThanOrEqual(1);
  await expect
    .poll(
      async () => Number(await host.getAttribute("data-arcade-active-hazards")),
      {
        timeout: 10_000,
        intervals: [50, 100],
      },
    )
    .toBe(5);
  await page.waitForTimeout(600);
  await expect(host).toHaveAttribute("data-arcade-active-hazards", "5");
  const activeFrame = await host.locator("canvas").screenshot();
  for (const assetPath of Object.values(fixtureHazardAssets)) {
    expect(
      assetStatuses.get(assetPath),
      `expected a successful ${assetPath} request`,
    ).toBe(200);
  }
  expectVisibleFixtureHazardTints(activeFrame, hazardFreeFrame);
  await expect(host).toHaveAttribute("data-arcade-status", "game-over", {
    timeout: 10_000,
  });

  await playMode.getByRole("button", { name: "Try again" }).click();
  await expect(host).toHaveAttribute("data-arcade-retry-count", "1");
  await expect(host).toHaveAttribute("data-arcade-status", /ready|playing/);
});

test("runs a three-type dodge collect pool through scoring and timer completion", async ({
  page,
}) => {
  test.setTimeout(45_000);
  const email = `pixi-dodge-collect-variety-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  const admin = adminClient();
  const pseudonymId = await pseudonymForEmail(admin, email);
  const document = createDodgeCollectHazardVarietyFixture();
  const arcadeSystem = document.systems.find(
    (system) => system.id === "arcade-loop",
  );
  expect(arcadeSystem?.mode).toBe("dodge-collect");
  expect(arcadeSystem?.hazards?.pool).toHaveLength(5);
  expect(arcadeSystem?.hazards?.types).toHaveLength(3);
  expect(hazardPoolVisualAssetIds(document)).toEqual([
    "bakery-parade-burnt-toast-01",
    "mushroom-cluster-01",
    "rock-small-01",
  ]);
  expect(hazardPoolMotionProfiles(document)).toEqual([
    "diagonal",
    "horizontal-sweep",
    "straight",
    "weave",
  ]);
  const projectId = await createPixiProject(admin, pseudonymId, document);

  await page.goto(`/games/${projectId}`);
  await page.getByRole("button", { name: "Play", exact: true }).click();
  const playMode = page.getByTestId("pixi-full-screen-play-mode");
  const host = playMode.getByTestId("game-engine-canvas-host");
  await expect(host.locator("canvas")).toBeVisible({ timeout: 15_000 });

  await expect
    .poll(
      async () =>
        Number(await host.getAttribute("data-arcade-warning-hazards")),
      { timeout: 10_000, intervals: [50, 100] },
    )
    .toBeGreaterThanOrEqual(1);
  await expect
    .poll(
      async () => Number(await host.getAttribute("data-arcade-active-hazards")),
      { timeout: 10_000, intervals: [50, 100] },
    )
    .toBe(5);
  const firstMotionFrame = await host.locator("canvas").screenshot();
  await page.waitForTimeout(350);
  const secondMotionFrame = await host.locator("canvas").screenshot();
  expectDiagonalRockMotion(firstMotionFrame, secondMotionFrame);
  await expect
    .poll(async () => Number(await host.getAttribute("data-arcade-score")), {
      timeout: 10_000,
      intervals: [100, 250],
    })
    .toBeGreaterThan(0);
  await expect(host).toHaveAttribute("data-arcade-status", "completed", {
    timeout: 15_000,
  });
});

async function pseudonymForEmail(
  admin: ReturnType<typeof adminClient>,
  email: string,
) {
  const { data: account, error: accountError } = await admin
    .from("accounts")
    .select("id")
    .eq("email", email)
    .single();
  expect(accountError).toBeNull();

  const { data: child, error: childError } = await admin
    .from("child_profiles")
    .select("id")
    .eq("account_id", account!.id)
    .single();
  expect(childError).toBeNull();

  const { data: pseudonym, error: pseudonymError } = await admin
    .from("user_pseudonyms")
    .select("pseudonym_id")
    .eq("child_profile_id", child!.id)
    .single();
  expect(pseudonymError).toBeNull();

  return pseudonym!.pseudonym_id as string;
}

function createHazardEntryFixture(): GameDocument {
  const outcome = buildStarterPromptCreationOutcome({
    gameName: "Three Edge Bakery",
    prompt:
      "Make a bakery game where a mixing bowl catches berry tarts and avoids burnt toast.",
    ageBand: "11-13",
  });
  expect(outcome.kind).toBe("create");
  if (outcome.kind !== "create") {
    throw new Error("Expected the deterministic catch/avoid fixture to build.");
  }

  const document = structuredClone(outcome.document);
  const scene = document.scenes.find(
    (candidate) => candidate.id === document.startSceneId,
  )!;
  const avoidEntity = scene.entities.find(
    (entity) => entity.components.arcadeObject?.role === "avoid",
  )!;
  const catchEntity = scene.entities.find(
    (entity) => entity.components.arcadeObject?.role === "catch",
  )!;
  const arcadeSystem = document.systems.find(
    (system) => system.id === "arcade-loop",
  );
  if (arcadeSystem?.id !== "arcade-loop" || !arcadeSystem.hazards) {
    throw new Error("Expected a generated pooled arcade system.");
  }

  catchEntity.components.spawner!.intervalMs = 5_000;
  avoidEntity.components.spawner!.intervalMs = 1_000;
  avoidEntity.components.fallingMotion!.speedY = 200;
  Object.assign(
    avoidEntity.components.spawner as unknown as Record<string, unknown>,
    {
      allowedEntries: ["top", "left", "right"],
      motionProfiles: ["straight"],
      weaveAmplitude: 32,
      weaveFrequency: 0.5,
    },
  );
  arcadeSystem.hazards.types[0].allowedEntries = ["top", "left", "right"];
  arcadeSystem.hazards.types[0].motionProfiles = ["straight"];
  const entryOrders = [
    ["top"],
    ["left"],
    ["right"],
    ["top"],
    ["left"],
  ] as const;
  for (const [index, member] of arcadeSystem.hazards.pool.entries()) {
    const entity = scene.entities.find(
      (candidate) => candidate.id === member.entityId,
    )!;
    entity.components.fallingMotion!.speedY = 200;
    Object.assign(entity.components.spawner!, {
      intervalMs: 1_000,
      allowedEntries: entryOrders[index],
      motionProfiles: ["straight"],
    });
  }

  const normalized = normalizeGameDocument(document);
  if (!normalized.ok) {
    throw new Error(
      normalized.issues
        .map((issue) => `${issue.path}: ${issue.message}`)
        .join("\n"),
    );
  }
  return normalized.document;
}

function createPooledHazardConcurrencyFixture(): GameDocument {
  const outcome = buildStarterPromptCreationOutcome({
    gameName: "Pooled Hazard Bakery",
    prompt:
      "Make a bakery game where a mixing bowl catches berry tarts and avoids burnt toast.",
    ageBand: "11-13",
  });
  expect(outcome.kind).toBe("create");
  if (outcome.kind !== "create") {
    throw new Error("Expected the generated catch/avoid fixture to build.");
  }

  const document = structuredClone(outcome.document);
  const scene = document.scenes.find(
    (candidate) => candidate.id === document.startSceneId,
  )!;
  const arcadeSystem = document.systems.find(
    (system) => system.id === "arcade-loop",
  );
  if (arcadeSystem?.id !== "arcade-loop" || !arcadeSystem.hazards) {
    throw new Error("Expected a generated pooled arcade system.");
  }
  configureThreeTypeHazardPool(arcadeSystem.hazards);
  applyDistinctHazardFixtureVisuals(scene, arcadeSystem.hazards);
  applyPrimaryFixtureTints(scene, arcadeSystem.hazards);
  arcadeSystem.lives.start = 1;
  arcadeSystem.difficulty = {
    preset: "very-hard",
    speedMultiplier: 1.5,
    spawnRateMultiplier: 1.5,
  };

  const player = scene.entities.find((entity) => entity.kind === "player")!;
  const playerPosition = player.components.transform!.position;
  player.components.collider = {
    shape: "rectangle",
    size: { width: scene.world.size.width, height: 32 },
    offset: { x: -playerPosition.x, y: 0 },
    isTrigger: false,
  };

  const lanes = [48, 120, 192, 264, 336];
  for (const [index, member] of arcadeSystem.hazards.pool.entries()) {
    const hazard = scene.entities.find(
      (entity) => entity.id === member.entityId,
    )!;
    Object.assign(hazard.components.spawner!, {
      intervalMs: 500,
      lanes: [lanes[index]],
      allowedEntries: ["top"],
      motionProfiles: ["straight"],
    });
  }
  const catchEntity = scene.entities.find(
    (entity) => entity.components.spawner?.objectRole === "catch",
  );
  if (catchEntity?.components.spawner) {
    catchEntity.components.spawner.intervalMs = 5_000;
  }

  return document;
}

function createDodgeCollectHazardVarietyFixture(): GameDocument {
  const outcome = buildStarterPromptCreationOutcome({
    gameName: "Dodge Collect Variety",
    prompt:
      "Make a bakery game where a mixing bowl catches berry tarts and avoids burnt toast.",
    ageBand: "11-13",
  });
  expect(outcome.kind).toBe("create");
  if (outcome.kind !== "create") {
    throw new Error("Expected the generated dodge/collect fixture to build.");
  }

  const document = structuredClone(outcome.document);
  const scene = document.scenes.find(
    (candidate) => candidate.id === document.startSceneId,
  )!;
  const arcadeSystem = document.systems.find(
    (system) => system.id === "arcade-loop",
  );
  if (arcadeSystem?.id !== "arcade-loop" || !arcadeSystem.hazards) {
    throw new Error("Expected a generated pooled arcade system.");
  }
  arcadeSystem.mode = "dodge-collect";
  arcadeSystem.timer = { durationMs: 10_000, endBehavior: "complete" };
  arcadeSystem.difficulty = {
    preset: "very-hard",
    speedMultiplier: 1.5,
    spawnRateMultiplier: 1.5,
  };
  configureThreeTypeHazardPool(arcadeSystem.hazards);
  applyDistinctHazardFixtureVisuals(scene, arcadeSystem.hazards);
  delete arcadeSystem.hazards.tuning;

  const paths = [
    { entries: ["top"], profiles: ["straight"], lane: 48 },
    { entries: ["left"], profiles: ["horizontal-sweep"], lane: 64 },
    { entries: ["right"], profiles: ["diagonal"], lane: 120 },
    { entries: ["top"], profiles: ["weave"], lane: 544 },
    { entries: ["right"], profiles: ["straight"], lane: 300 },
  ] as const;
  for (const [index, member] of arcadeSystem.hazards.pool.entries()) {
    const hazard = scene.entities.find(
      (entity) => entity.id === member.entityId,
    )!;
    const path = paths[index];
    Object.assign(hazard.components.spawner!, {
      intervalMs: 600,
      lanes: [path.lane],
      allowedEntries: path.entries,
      motionProfiles: path.profiles,
    });
  }
  const [burntToastType, flourPuffType, icyGustType] =
    arcadeSystem.hazards.types;
  Object.assign(burntToastType, {
    allowedEntries: ["top"],
    motionProfiles: ["straight", "weave"],
  });
  Object.assign(flourPuffType, {
    allowedEntries: ["left", "right"],
    motionProfiles: ["straight", "horizontal-sweep"],
  });
  Object.assign(icyGustType, {
    allowedEntries: ["right"],
    motionProfiles: ["straight", "diagonal"],
  });
  const catchEntity = scene.entities.find(
    (entity) => entity.components.spawner?.objectRole === "catch",
  );
  if (catchEntity?.components.spawner && catchEntity.components.fallingMotion) {
    catchEntity.components.spawner.intervalMs = 250;
    catchEntity.components.spawner.lanes = [300];
    catchEntity.components.fallingMotion.speedY = 400;
  }

  const normalized = normalizeGameDocument(document);
  if (!normalized.ok) {
    throw new Error(
      normalized.issues
        .map((issue) => `${issue.path}: ${issue.message}`)
        .join("\n"),
    );
  }
  return normalized.document;
}

function createHazardFreeVisualFixture(document: GameDocument) {
  const baseline = structuredClone(document);
  const scene = baseline.scenes.find(
    (candidate) => candidate.id === baseline.startSceneId,
  );
  const arcadeSystem = baseline.systems.find(
    (system) => system.id === "arcade-loop",
  );
  if (!scene || arcadeSystem?.id !== "arcade-loop") {
    throw new Error("Expected an arcade scene for the baseline fixture.");
  }
  const pooledIds = new Set(
    arcadeSystem.hazards?.pool.map((member) => member.entityId),
  );
  for (const entity of scene.entities) {
    if (pooledIds.has(entity.id) && entity.components.visual) {
      entity.components.visual.opacity = 0;
    }
  }
  return baseline;
}

function configureThreeTypeHazardPool(
  hazards: NonNullable<
    Extract<GameDocument["systems"][number], { id: "arcade-loop" }>["hazards"]
  >,
) {
  const [burntToastType] = hazards.types;
  if (!burntToastType) {
    throw new Error("Expected a generated hazard type.");
  }
  const flourPuffType: typeof burntToastType = {
    ...structuredClone(burntToastType),
    id: "flour-puff-type",
    label: "Flour Puff",
    baseSpeed: 120,
    speedVariation: 0.1,
    allowedEntries: ["top", "left", "right"],
    motionProfiles: ["straight", "diagonal", "weave", "horizontal-sweep"],
  };
  const icyGustType: typeof burntToastType = {
    ...structuredClone(burntToastType),
    id: "icy-gust-type",
    label: "Icy Gust",
    baseSpeed: 180,
    speedVariation: 0.2,
    allowedEntries: ["top", "left", "right"],
    motionProfiles: ["straight", "diagonal", "weave", "horizontal-sweep"],
  };
  burntToastType.allowedEntries = ["top", "left", "right"];
  burntToastType.motionProfiles = [
    "straight",
    "diagonal",
    "weave",
    "horizontal-sweep",
  ];
  hazards.types = [burntToastType, flourPuffType, icyGustType];
  const allocatedTypeIds = [
    burntToastType.id,
    flourPuffType.id,
    icyGustType.id,
    burntToastType.id,
    flourPuffType.id,
  ];
  hazards.pool = hazards.pool.map((member, index) => ({
    ...member,
    hazardTypeId: allocatedTypeIds[index],
  }));
}

function applyDistinctHazardFixtureVisuals(
  scene: GameDocument["scenes"][number],
  hazards: NonNullable<
    Extract<GameDocument["systems"][number], { id: "arcade-loop" }>["hazards"]
  >,
) {
  const assetIdByType = new Map([
    [hazards.types[0]?.id, "bakery-parade-burnt-toast-01"],
    [hazards.types[1]?.id, "mushroom-cluster-01"],
    [hazards.types[2]?.id, "rock-small-01"],
  ]);
  const labelByType = new Map(
    hazards.types.map((type) => [type.id, type.label]),
  );
  for (const member of hazards.pool) {
    const entity = scene.entities.find(
      (candidate) => candidate.id === member.entityId,
    );
    const assetId = assetIdByType.get(member.hazardTypeId);
    if (!entity?.components.visual || !assetId) {
      throw new Error("Expected every pooled hazard to have a fixture visual.");
    }
    entity.name = labelByType.get(member.hazardTypeId) ?? entity.name;
    entity.components.visual = { mode: "asset", assetId, opacity: 1 };
  }
}

function applyPrimaryFixtureTints(
  scene: GameDocument["scenes"][number],
  hazards: NonNullable<
    Extract<GameDocument["systems"][number], { id: "arcade-loop" }>["hazards"]
  >,
) {
  const tintByType = new Map([
    [hazards.types[0]?.id, "#ff0000"],
    [hazards.types[1]?.id, "#00ff00"],
    [hazards.types[2]?.id, "#0000ff"],
  ]);
  for (const member of hazards.pool) {
    const entity = scene.entities.find(
      (candidate) => candidate.id === member.entityId,
    );
    const tint = tintByType.get(member.hazardTypeId);
    if (entity?.components.visual?.mode !== "asset" || !tint) {
      throw new Error("Expected an asset-backed hazard for fixture tinting.");
    }
    entity.components.visual.tint = tint;
  }
}

function hazardPoolEntityNames(document: GameDocument) {
  const scene = document.scenes.find(
    (candidate) => candidate.id === document.startSceneId,
  );
  const arcadeSystem = document.systems.find(
    (system) => system.id === "arcade-loop",
  );
  if (!scene || arcadeSystem?.id !== "arcade-loop") {
    throw new Error("Expected an arcade scene for the name assertion.");
  }
  return [
    ...new Set(
      arcadeSystem.hazards?.pool.map(
        (member) =>
          scene.entities.find((candidate) => candidate.id === member.entityId)
            ?.name ?? "",
      ),
    ),
  ].sort();
}

function hazardPoolVisualAssetIds(document: GameDocument) {
  const scene = document.scenes.find(
    (candidate) => candidate.id === document.startSceneId,
  );
  const arcadeSystem = document.systems.find(
    (system) => system.id === "arcade-loop",
  );
  if (!scene || arcadeSystem?.id !== "arcade-loop") {
    throw new Error("Expected an arcade scene for the visual assertion.");
  }
  return [
    ...new Set(
      arcadeSystem.hazards?.pool.map((member) => {
        const entity = scene.entities.find(
          (candidate) => candidate.id === member.entityId,
        );
        return entity?.components.visual?.mode === "asset"
          ? entity.components.visual.assetId
          : "";
      }),
    ),
  ].sort();
}

function hazardPoolMotionProfiles(document: GameDocument) {
  const scene = document.scenes.find(
    (candidate) => candidate.id === document.startSceneId,
  );
  const arcadeSystem = document.systems.find(
    (system) => system.id === "arcade-loop",
  );
  if (!scene || arcadeSystem?.id !== "arcade-loop") {
    throw new Error("Expected an arcade scene for the motion assertion.");
  }
  return [
    ...new Set(
      arcadeSystem.hazards?.pool.flatMap((member) => {
        const entity = scene.entities.find(
          (candidate) => candidate.id === member.entityId,
        );
        return entity?.components.spawner?.motionProfiles ?? [];
      }),
    ),
  ].sort();
}

async function createPixiProject(
  admin: SupabaseClient,
  pseudonymId: string,
  document: GameDocument,
) {
  const { data: project, error: projectError } = await admin
    .from("projects")
    .insert({
      pseudonym_id: pseudonymId,
      name: document.title,
      genre: "top_down",
      template_id: "new-engine-v1",
    })
    .select("id")
    .single();
  expect(projectError).toBeNull();

  const { error: saveError } = await admin.rpc("save_game_document_version", {
    p_project_id: project!.id,
    p_pseudonym_id: pseudonymId,
    p_schema_version: document.schemaVersion,
    p_document: JSON.parse(JSON.stringify(document)),
    p_expected_version_id: null,
  });
  expect(saveError).toBeNull();

  return project!.id as string;
}

type DecodedPng = {
  width: number;
  height: number;
  bytesPerPixel: number;
  rows: Buffer<ArrayBufferLike>[];
};

function changedPixelsByEntryEdge(
  baseline: DecodedPng,
  frame: DecodedPng,
  bandSize: number,
) {
  expect({ width: frame.width, height: frame.height }).toEqual({
    width: baseline.width,
    height: baseline.height,
  });
  const changes = { top: 0, left: 0, right: 0 };

  for (let y = 0; y < frame.height; y++) {
    for (let x = 0; x < frame.width; x++) {
      const offset = x * frame.bytesPerPixel;
      const changed = [0, 1, 2].some(
        (channel) =>
          frame.rows[y][offset + channel] !==
          baseline.rows[y][offset + channel],
      );
      if (!changed) {
        continue;
      }
      if (y < bandSize) {
        changes.top += 1;
      }
      if (x < bandSize) {
        changes.left += 1;
      }
      if (x >= frame.width - bandSize) {
        changes.right += 1;
      }
    }
  }

  return changes;
}

function decodePng(png: Buffer): DecodedPng {
  expect([...png.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);

  let offset = 8;
  let width = 0;
  let height = 0;
  let colorType = -1;
  const idatChunks: Buffer[] = [];

  while (offset < png.length) {
    const length = png.readUInt32BE(offset);
    const type = png.subarray(offset + 4, offset + 8).toString("ascii");
    const data = png.subarray(offset + 8, offset + 8 + length);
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

  const bytesPerPixel = colorType === 6 ? 4 : 3;
  expect([2, 6]).toContain(colorType);
  const rgba = inflateSync(Buffer.concat(idatChunks));
  const rowLength = 1 + width * bytesPerPixel;
  const rows: Buffer<ArrayBufferLike>[] = [];
  let previousRow: Buffer<ArrayBufferLike> = Buffer.alloc(
    width * bytesPerPixel,
  );

  for (let y = 0; y < height; y++) {
    const rowStart = y * rowLength;
    const row = decodePngScanline(
      rgba[rowStart],
      rgba.subarray(rowStart + 1, rowStart + rowLength),
      previousRow,
      bytesPerPixel,
    );
    rows.push(row);
    previousRow = row;
  }

  return { width, height, bytesPerPixel, rows };
}

function expectVisibleFixtureHazardTints(
  frame: Buffer,
  hazardFreeFrame: Buffer,
) {
  const active = decodePng(frame);
  const baseline = decodePng(hazardFreeFrame);
  expect({ width: active.width, height: active.height }).toEqual({
    width: baseline.width,
    height: baseline.height,
  });
  const counts = { red: 0, green: 0, blue: 0 };
  const masks = {
    red: new Set<number>(),
    green: new Set<number>(),
    blue: new Set<number>(),
  };
  for (let y = 0; y < active.height; y++) {
    for (let x = 0; x < active.width; x++) {
      const offset = x * active.bytesPerPixel;
      const changed = [0, 1, 2].some(
        (channel) =>
          active.rows[y][offset + channel] !==
          baseline.rows[y][offset + channel],
      );
      if (!changed) {
        continue;
      }
      const [red, green, blue] = [
        active.rows[y][offset],
        active.rows[y][offset + 1],
        active.rows[y][offset + 2],
      ];
      if (red >= 32 && red >= green * 1.5 && red >= blue * 1.5) {
        counts.red += 1;
        masks.red.add(y * active.width + x);
      }
      if (green >= 32 && green >= red * 1.5 && green >= blue * 1.5) {
        counts.green += 1;
        masks.green.add(y * active.width + x);
      }
      if (blue >= 32 && blue >= red * 1.5 && blue >= green * 1.5) {
        counts.blue += 1;
        masks.blue.add(y * active.width + x);
      }
    }
  }
  for (const [tint, count] of Object.entries(counts)) {
    expect(count, `expected visible ${tint} hazard pixels`).toBeGreaterThan(8);
    const components = connectedTintComponents(
      masks[tint as keyof typeof masks],
      active.width,
    );
    const sourcePath =
      fixtureHazardAssets[tint as keyof typeof fixtureHazardAssets];
    const channel = tint === "red" ? 0 : tint === "green" ? 1 : 2;
    const bestMaskIoU = Math.max(
      ...components
        .filter((component) => component.count > 8)
        .map((component) =>
          componentSourceMaskIoU(component, active.width, sourcePath, channel),
        ),
    );
    expect(
      bestMaskIoU,
      `expected the ${tint} hazard to retain its source alpha silhouette`,
    ).toBeGreaterThan(0.75);
  }
}

type TintComponent = {
  count: number;
  pixels: Set<number>;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
};

function connectedTintComponents(mask: Set<number>, width: number) {
  const remaining = new Set(mask);
  const components: TintComponent[] = [];
  while (remaining.size > 0) {
    const first = remaining.values().next().value as number;
    remaining.delete(first);
    const queue = [first];
    let count = 0;
    let minX = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    const pixels = new Set<number>();
    for (let index = 0; index < queue.length; index += 1) {
      const pixel = queue[index];
      const x = pixel % width;
      const y = Math.floor(pixel / width);
      count += 1;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
      pixels.add(pixel);
      for (const neighbor of [
        pixel - width - 1,
        pixel - width,
        pixel - width + 1,
        pixel - 1,
        pixel + 1,
        pixel + width - 1,
        pixel + width,
        pixel + width + 1,
      ]) {
        const neighborX = neighbor % width;
        if (
          remaining.has(neighbor) &&
          (neighborX === x || Math.abs(neighborX - x) === 1)
        ) {
          remaining.delete(neighbor);
          queue.push(neighbor);
        }
      }
    }
    components.push({ count, pixels, minX, maxX, minY, maxY });
  }
  return components;
}

function componentSourceMaskIoU(
  component: TintComponent,
  frameWidth: number,
  assetPath: string,
  tintChannel: number,
) {
  const source = decodePng(readFileSync(assetPath));
  const componentWidth = component.maxX - component.minX + 1;
  const componentHeight = component.maxY - component.minY + 1;
  let intersection = 0;
  let union = 0;
  for (let y = 0; y < componentHeight; y++) {
    for (let x = 0; x < componentWidth; x++) {
      const sourceX = Math.min(
        source.width - 1,
        Math.floor((x / componentWidth) * source.width),
      );
      const sourceY = Math.min(
        source.height - 1,
        Math.floor((y / componentHeight) * source.height),
      );
      const sourceOffset = sourceX * source.bytesPerPixel;
      const sourceAlpha =
        source.bytesPerPixel === 4
          ? source.rows[sourceY][sourceOffset + 3]
          : 255;
      const sourceFilled =
        sourceAlpha >= 32 &&
        source.rows[sourceY][sourceOffset + tintChannel] >= 32;
      const observedFilled = component.pixels.has(
        (component.minY + y) * frameWidth + component.minX + x,
      );
      if (sourceFilled && observedFilled) {
        intersection += 1;
      }
      if (sourceFilled || observedFilled) {
        union += 1;
      }
    }
  }
  return union === 0 ? 0 : intersection / union;
}

function expectDiagonalRockMotion(first: Buffer, second: Buffer) {
  const rockPath =
    "public/game-engine-assets/map/props/rocks/rock-small-01.png";
  const excludedPaths = [
    "public/game-engine-assets/arcade/hazards/bakery-parade-burnt-toast-01.png",
    "public/game-engine-assets/map/props/plants/mushroom-cluster-01.png",
  ];
  const before = visibleAssetCentroid(first, rockPath, excludedPaths);
  const after = visibleAssetCentroid(second, rockPath, excludedPaths);

  expect(
    Math.abs(after.x - before.x),
    "expected diagonal horizontal travel",
  ).toBeGreaterThan(3);
  expect(
    Math.abs(after.y - before.y),
    "expected diagonal vertical travel",
  ).toBeGreaterThan(3);
}

function visibleAssetCentroid(
  frame: Buffer,
  assetPath: string,
  excludedAssetPaths: string[],
) {
  const targetColors = opaquePngColors(readFileSync(assetPath));
  for (const excludedPath of excludedAssetPaths) {
    for (const color of opaquePngColors(readFileSync(excludedPath))) {
      targetColors.delete(color);
    }
  }

  const decoded = decodePng(frame);
  let count = 0;
  let totalX = 0;
  let totalY = 0;
  for (let y = 0; y < decoded.height; y++) {
    for (let x = 0; x < decoded.width; x++) {
      const offset = x * decoded.bytesPerPixel;
      const color = `${decoded.rows[y][offset]}:${decoded.rows[y][offset + 1]}:${decoded.rows[y][offset + 2]}`;
      if (targetColors.has(color)) {
        count += 1;
        totalX += x;
        totalY += y;
      }
    }
  }
  expect(count, `expected visible pixels from ${assetPath}`).toBeGreaterThan(2);
  return { x: totalX / count, y: totalY / count };
}

function opaquePngColors(png: Buffer) {
  const decoded = decodePng(png);
  const colors = new Set<string>();
  for (const row of decoded.rows) {
    for (let x = 0; x < decoded.width; x++) {
      const offset = x * decoded.bytesPerPixel;
      const alpha = decoded.bytesPerPixel === 4 ? row[offset + 3] : 255;
      if (alpha >= 240) {
        colors.add(`${row[offset]}:${row[offset + 1]}:${row[offset + 2]}`);
      }
    }
  }
  return colors;
}

const hasOpaqueColorVariety = (png: Buffer, minimumColors: number): boolean => {
  expect([...png.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);

  let offset = 8;
  let width = 0;
  let height = 0;
  let colorType = -1;
  const idatChunks: Buffer[] = [];

  while (offset < png.length) {
    const length = png.readUInt32BE(offset);
    const type = png.subarray(offset + 4, offset + 8).toString("ascii");
    const data = png.subarray(offset + 8, offset + 8 + length);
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

  const bytesPerPixel = colorType === 6 ? 4 : 3;
  expect([2, 6]).toContain(colorType);

  const rgba = inflateSync(Buffer.concat(idatChunks));
  const rowLength = 1 + width * bytesPerPixel;
  let previousRow: Buffer<ArrayBufferLike> = Buffer.alloc(
    width * bytesPerPixel,
  );
  const opaqueColors = new Set<string>();

  for (let y = 0; y < height; y++) {
    const rowStart = y * rowLength;
    const row = decodePngScanline(
      rgba[rowStart],
      rgba.subarray(rowStart + 1, rowStart + rowLength),
      previousRow,
      bytesPerPixel,
    );

    for (let x = 0; x < width; x++) {
      const pixelStart = x * bytesPerPixel;
      const alpha = colorType === 6 ? row[pixelStart + 3] : 255;
      if (alpha > 0) {
        opaqueColors.add(
          `${row[pixelStart]}:${row[pixelStart + 1]}:${row[pixelStart + 2]}`,
        );
      }
      if (opaqueColors.size >= minimumColors) {
        return true;
      }
    }

    previousRow = row;
  }

  return false;
};

const decodePngScanline = (
  filterType: number,
  filtered: Buffer<ArrayBufferLike>,
  previousRow: Buffer<ArrayBufferLike>,
  bytesPerPixel: number,
): Buffer<ArrayBufferLike> => {
  const row = Buffer.alloc(filtered.length);

  for (let index = 0; index < filtered.length; index++) {
    const left = index >= bytesPerPixel ? row[index - bytesPerPixel] : 0;
    const up = previousRow[index] ?? 0;
    const upLeft =
      index >= bytesPerPixel ? (previousRow[index - bytesPerPixel] ?? 0) : 0;
    const value = filtered[index];

    if (filterType === 0) {
      row[index] = value;
      continue;
    }
    if (filterType === 1) {
      row[index] = (value + left) & 0xff;
      continue;
    }
    if (filterType === 2) {
      row[index] = (value + up) & 0xff;
      continue;
    }
    if (filterType === 3) {
      row[index] = (value + Math.floor((left + up) / 2)) & 0xff;
      continue;
    }
    if (filterType === 4) {
      row[index] = (value + paethPredictor(left, up, upLeft)) & 0xff;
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
