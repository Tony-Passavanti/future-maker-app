import { randomUUID } from "node:crypto";
import { loadEnvFile } from "node:process";
import { inflateSync } from "node:zlib";

import { expect, test } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import type { GameDocument } from "../../lib/game-engine/types";
import { buildStarterPromptCreationOutcome } from "../../lib/starter-prompts/starterGeneration";

try {
  loadEnvFile(".env.local");
} catch {
  // optional in CI
}

const password = "correct-horse-battery-staple";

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
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/);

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
    .toEqual({ height: 640, width: 960 });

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

test("runs two simultaneous pooled hazards through warning collision and retry", async ({
  page,
}) => {
  test.setTimeout(45_000);
  const email = `pixi-pooled-hazards-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  const admin = adminClient();
  const pseudonymId = await pseudonymForEmail(admin, email);
  const document = createPooledHazardConcurrencyFixture();
  const projectId = await createPixiProject(admin, pseudonymId, document);

  await page.goto(`/games/${projectId}`);
  await page.getByRole("button", { name: "Play", exact: true }).click();
  const playMode = page.getByTestId("pixi-full-screen-play-mode");
  await expect(playMode).toBeVisible();
  const host = playMode.getByTestId("game-engine-canvas-host");
  await expect(host.locator("canvas")).toBeVisible({ timeout: 15_000 });

  await expect
    .poll(async () => Number(await host.getAttribute("data-arcade-warning-hazards")), {
      timeout: 10_000,
      intervals: [50, 100],
    })
    .toBeGreaterThanOrEqual(1);
  await expect
    .poll(async () => Number(await host.getAttribute("data-arcade-active-hazards")), {
      timeout: 10_000,
      intervals: [50, 100],
    })
    .toBe(2);
  await expect(host).toHaveAttribute("data-arcade-status", "game-over", {
    timeout: 10_000,
  });

  await playMode.getByRole("button", { name: "Try again" }).click();
  await expect(host).toHaveAttribute("data-arcade-retry-count", "1");
  await expect(host).toHaveAttribute("data-arcade-status", /ready|playing/);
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

  return document;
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
  arcadeSystem.lives.start = 1;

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
