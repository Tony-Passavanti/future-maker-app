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
const gameRouteTimeout = { timeout: 15_000 };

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
  await expect(page).toHaveURL(/\/my-account$/);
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
    assets?: Array<{
      id?: string;
      source?: {
        type?: string;
        catalogAssetId?: string;
        role?: string;
        styleContract?: string;
      };
    }>;
    inventory?: {
      items?: Array<{
        id?: string;
        name?: string;
      }>;
    };
    systems?: Array<{
      id?: string;
      lives?: { start?: number; max?: number };
      timer?: { durationMs?: number; endBehavior?: string };
      difficulty?: {
        preset?: string;
        speedMultiplier?: number;
        spawnRateMultiplier?: number;
      };
      hazards?: {
        poolCapacity?: number;
        types?: Array<{ id?: string; label?: string; spawnWeight?: number }>;
        pool?: Array<{ entityId?: string; hazardTypeId?: string }>;
        tuning?: {
          maxConcurrent?: number;
          frequencyMultiplier?: number;
          globalSpeedMultiplier?: number;
          movementVariety?: string;
          types?: Record<
            string,
            {
              speedMultiplier?: number;
              spawnWeight?: number;
              motionProfiles?: string[];
            }
          >;
        };
      };
      checkpoints?: { enabled?: boolean };
    }>;
    scenes?: Array<{
      entities?: Array<{
        id?: string;
        components?: {
          visual?: {
            mode?: string;
            assetId?: string;
            animation?: string;
            opacity?: number;
          };
          transform?: {
            position?: { x?: number; y?: number };
            size?: { width?: number; height?: number };
          };
          playerControl?: { speed?: number };
          arcadeObject?: { role?: string };
          collider?: {
            shape?: string;
            size?: { width?: number; height?: number };
            radius?: number;
          };
          checkpoint?: {
            checkpointId?: string;
            spawnId?: string;
          };
          inventoryPickup?: {
            itemId?: string;
          };
          goal?: {
            requiredItemId?: string;
            lockedPrompt?: string;
            successPrompt?: string;
          };
          dialogue?: {
            lines?: string[];
          };
        };
      }>;
    }>;
  };
}

test("Chatty makes the Pixi character move faster", async ({ page }) => {
  const email = `pixi-chatty-speed-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  const dialog = page.getByRole("dialog", { name: /start a new game/i });
  await dialog
    .getByLabel(/starter idea/i)
    .fill("a fairy adventure where i save a lost teddy bear");
  await dialog.getByRole("button", { name: /see plan/i }).click();
  await dialog.getByLabel(/game name/i).fill("Teddy Rescue");
  await dialog.getByRole("button", { name: /make it/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/, gameRouteTimeout);
  const sessionMarker = page.getByTestId("editor-session-id");
  await expect(sessionMarker).toHaveAttribute("data-session-id", /\S+/);
  const sessionId = (await sessionMarker.getAttribute("data-session-id"))!;

  const previewHost = page.getByTestId("game-engine-canvas-host");
  await expect(previewHost).toHaveAttribute("data-player-speed", "220");

  const chatty = page.getByTestId("editor-chatty-pane");
  await chatty.getByLabel("Message Chatty").fill("Make the character faster");
  await chatty.getByRole("button", { name: "Send" }).click();

  await expect(previewHost).toHaveAttribute("data-player-speed", "275");
  await expect(
    chatty.getByText("I made the character move faster.", { exact: true }),
  ).toBeVisible();

  const { data: interaction } = await adminClient()
    .from("ai_interactions")
    .select("session_id, response_disposition")
    .eq("prompt_text", "Make the character faster")
    .order("created_at", { ascending: false })
    .limit(1)
    .single();
  expect(interaction).toMatchObject({
    session_id: sessionId,
    response_disposition: "accepted",
  });

  await page.reload();
  await expect(previewHost).toHaveAttribute("data-player-speed", "275");
});

test("Chatty changes arcade lives for a Pixi catch/avoid game", async ({
  page,
}) => {
  const email = `pixi-chatty-arcade-lives-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  const dialog = page.getByRole("dialog", { name: /start a new game/i });
  await dialog
    .getByLabel(/starter idea/i)
    .fill("catch falling stars and avoid rocks");
  await dialog.getByRole("button", { name: /see plan/i }).click();
  await dialog.getByLabel(/game name/i).fill("Star Catcher");
  await dialog.getByRole("button", { name: /make it/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/, gameRouteTimeout);
  const projectId = page.url().split("/").at(-1)!;

  const sessionMarker = page.getByTestId("editor-session-id");
  await expect(sessionMarker).toHaveAttribute("data-session-id", /\S+/);
  const sessionId = (await sessionMarker.getAttribute("data-session-id"))!;

  const previewHost = page.getByTestId("game-engine-canvas-host");
  await expect(previewHost).toHaveAttribute("data-arcade-lives", "3");

  const chatty = page.getByTestId("editor-chatty-pane");
  await chatty.getByLabel("Message Chatty").fill("Change lives to 5");
  await chatty.getByRole("button", { name: "Send" }).click();

  await expect(previewHost).toHaveAttribute("data-arcade-lives", "5");
  await expect(
    chatty.getByText("I changed the arcade lives to 5.", { exact: true }),
  ).toBeVisible();

  const { data: interaction } = await adminClient()
    .from("ai_interactions")
    .select("session_id, response_disposition")
    .eq("prompt_text", "Change lives to 5")
    .order("created_at", { ascending: false })
    .limit(1)
    .single();
  expect(interaction).toMatchObject({
    session_id: sessionId,
    response_disposition: "accepted",
  });

  const document = await loadCurrentGameDocument(projectId);
  expect(document.systems).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        id: "arcade-loop",
        lives: expect.objectContaining({ start: 5, max: 5 }),
      }),
    ]),
  );

  await page.reload();
  await expect(previewHost).toHaveAttribute("data-arcade-lives", "5");
});

test("Chatty adds one distinct server-owned hazard type atomically", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const email = `pixi-chatty-add-hazard-type-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  const dialog = page.getByRole("dialog", { name: /start a new game/i });
  await dialog
    .getByLabel(/starter idea/i)
    .fill("catch falling stars and avoid rocks");
  await dialog.getByRole("button", { name: /see plan/i }).click();
  await dialog.getByLabel(/game name/i).fill("Branch Dodge");
  await dialog.getByRole("button", { name: /make it/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/, gameRouteTimeout);
  const projectId = page.url().split("/").at(-1)!;

  const before = await loadCurrentGameDocument(projectId);
  const beforeArcade = before.systems?.find(
    (system) => system.id === "arcade-loop",
  );
  expect(beforeArcade?.hazards?.types?.length).toBe(1);

  const chatty = page.getByTestId("editor-chatty-pane");
  const prompt = "Add falling branches as another hazard.";
  await chatty.getByLabel("Message Chatty").fill(prompt);
  await chatty.getByRole("button", { name: "Send" }).click();
  await expect(
    chatty.getByText("I added Falling Branches as another hazard.", {
      exact: true,
    }),
  ).toBeVisible();

  const after = await loadCurrentGameDocument(projectId);
  const afterArcade = after.systems?.find(
    (system) => system.id === "arcade-loop",
  );
  expect(afterArcade?.hazards?.types).toHaveLength(2);
  const addedType = afterArcade?.hazards?.types?.find(
    (hazardType) => hazardType.label === "Falling Branches",
  );
  expect(addedType?.id).toEqual(expect.any(String));
  const addedMember = afterArcade?.hazards?.pool?.find(
    (member) => member.hazardTypeId === addedType?.id,
  );
  expect(addedMember?.entityId).toEqual(expect.any(String));
  const addedEntity = after.scenes
    ?.flatMap((scene) => scene.entities ?? [])
    .find((entity) => entity.id === addedMember?.entityId);
  const copiedAsset = after.assets?.find(
    (asset) => asset.source?.catalogAssetId === "jungle-vine-loop",
  );
  expect(addedEntity?.components?.visual?.assetId).toBe(copiedAsset?.id);

  await page.reload();
  const reloaded = await loadCurrentGameDocument(projectId);
  const reloadedArcade = reloaded.systems?.find(
    (system) => system.id === "arcade-loop",
  );
  expect(reloadedArcade?.hazards?.types).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ label: "Falling Branches" }),
    ]),
  );
});

test("Chatty leaves a three-type game unchanged with bounded guidance", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const email = `pixi-chatty-max-hazard-types-${randomUUID()}@fms.local`;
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
  await dialog.getByRole("button", { name: /make it/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/, { timeout: 45_000 });
  const projectId = page.url().split("/").at(-1)!;
  const before = await loadCurrentGameDocument(projectId);
  const beforeArcade = before.systems?.find(
    (system) => system.id === "arcade-loop",
  );
  expect(beforeArcade?.hazards?.types).toHaveLength(3);

  const chatty = page.getByTestId("editor-chatty-pane");
  await chatty
    .getByLabel("Message Chatty")
    .fill("Add falling branches as another hazard.");
  await chatty.getByRole("button", { name: "Send" }).click();
  await expect(
    chatty.getByText(
      "This game already has the maximum of three hazard types.",
      { exact: true },
    ),
  ).toBeVisible();

  expect(await loadCurrentGameDocument(projectId)).toEqual(before);
});

test("Chatty keeps the complete young arcade profile for protected tuning requests", async ({
  page,
}) => {
  test.setTimeout(150_000);
  const email = `pixi-chatty-young-policy-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email, String(new Date().getUTCFullYear() - 6));

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  const dialog = page.getByRole("dialog", { name: /start a new game/i });
  await dialog
    .getByLabel(/starter idea/i)
    .fill("catch falling stars and avoid rocks");
  await dialog.getByRole("button", { name: /see plan/i }).click();
  await dialog.getByLabel(/game name/i).fill("Young Star Catcher");
  await dialog.getByRole("button", { name: /make it/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/, gameRouteTimeout);
  const projectId = page.url().split("/").at(-1)!;

  const chatty = page.getByTestId("editor-chatty-pane");
  await chatty.getByLabel("Message Chatty").fill("Make the arcade harder");
  await chatty.getByRole("button", { name: "Send" }).click();
  await expect(
    chatty.getByText("I kept this game comfortable and easy to follow.", {
      exact: true,
    }),
  ).toBeVisible();

  const guidance = chatty.getByText(
    "I kept this game comfortable and easy to follow.",
    { exact: true },
  );
  for (const [index, prompt] of [
    "Add more hazards",
    "Spawn hazards more often",
    "Spawn hazards less often",
    "Make hazards faster",
    "Make the rocks slower",
    "Make movement less predictable",
    "Make the rocks zigzag",
    "Add more rocks",
  ].entries()) {
    await chatty.getByLabel("Message Chatty").fill(prompt);
    await chatty.getByRole("button", { name: "Send" }).click();
    await expect(guidance).toHaveCount(index + 2);
  }

  await chatty
    .getByLabel("Message Chatty")
    .fill("Add falling branches as another hazard.");
  await chatty.getByRole("button", { name: "Send" }).click();
  await expect(
    chatty.getByText("I added Falling Branches as another hazard.", {
      exact: true,
    }),
  ).toBeVisible();

  const document = await loadCurrentGameDocument(projectId);
  const arcade = document.systems?.find(
    (system) => system.id === "arcade-loop",
  );
  expect(arcade).toMatchObject({
    difficulty: {
      preset: "easy",
      speedMultiplier: 0.75,
      spawnRateMultiplier: 0.8,
    },
    hazards: {
      tuning: { maxConcurrent: 1, movementVariety: "straight-only" },
    },
  });
  expect(arcade?.hazards?.tuning?.frequencyMultiplier).toBeUndefined();
  expect(arcade?.hazards?.tuning?.globalSpeedMultiplier).toBeUndefined();
  expect(arcade?.hazards?.tuning?.types).toBeUndefined();
  expect(arcade?.hazards?.types).toHaveLength(2);
  const protectedEntities =
    document.scenes
      ?.flatMap((scene) => scene.entities ?? [])
      .filter(
        (entity) =>
          entity.components?.playerControl ||
          entity.components?.arcadeObject?.role === "catch" ||
          entity.components?.arcadeObject?.role === "avoid",
      ) ?? [];
  expect(
    protectedEntities.find((entity) => entity.components?.playerControl)
      ?.components?.playerControl?.speed,
  ).toBe(220);
  for (const entity of protectedEntities.filter(
    (candidate) => candidate.components?.arcadeObject,
  )) {
    const transform = entity.components?.transform?.size;
    const collider = entity.components?.collider;
    expect(transform).toBeDefined();
    if (collider?.shape === "rectangle") {
      expect(collider.size).toEqual(transform);
    } else {
      expect(collider?.radius).toBe(
        Math.min(transform!.width!, transform!.height!) / 2,
      );
    }
  }

  await page.reload();
  await expect(page.getByTestId("game-engine-canvas-host")).toHaveAttribute(
    "data-player-speed",
    "220",
  );
});

test("Chatty changes arcade timer for a Pixi catch/avoid game", async ({
  page,
}) => {
  const email = `pixi-chatty-arcade-timer-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  const dialog = page.getByRole("dialog", { name: /start a new game/i });
  await dialog
    .getByLabel(/starter idea/i)
    .fill("catch falling stars and avoid rocks");
  await dialog.getByRole("button", { name: /see plan/i }).click();
  await dialog.getByLabel(/game name/i).fill("Timed Star Catcher");
  await dialog.getByRole("button", { name: /make it/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/, gameRouteTimeout);
  const projectId = page.url().split("/").at(-1)!;

  const sessionMarker = page.getByTestId("editor-session-id");
  await expect(sessionMarker).toHaveAttribute("data-session-id", /\S+/);
  const sessionId = (await sessionMarker.getAttribute("data-session-id"))!;

  const previewHost = page.getByTestId("game-engine-canvas-host");
  await expect(previewHost).toHaveAttribute("data-arcade-timer-ms", "");

  const chatty = page.getByTestId("editor-chatty-pane");
  await chatty.getByLabel("Message Chatty").fill("Set the timer to 45 seconds");
  await chatty.getByRole("button", { name: "Send" }).click();

  await expect(previewHost).toHaveAttribute(
    "data-arcade-timer-ms",
    /^[1-4][0-9]{4}$/,
  );
  await expect(
    chatty.getByText("I changed the arcade timer to 45 seconds.", {
      exact: true,
    }),
  ).toBeVisible();

  const { data: interaction } = await adminClient()
    .from("ai_interactions")
    .select("session_id, response_disposition")
    .eq("prompt_text", "Set the timer to 45 seconds")
    .order("created_at", { ascending: false })
    .limit(1)
    .single();
  expect(interaction).toMatchObject({
    session_id: sessionId,
    response_disposition: "accepted",
  });

  const document = await loadCurrentGameDocument(projectId);
  expect(document.systems).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        id: "arcade-loop",
        timer: {
          durationMs: 45000,
          endBehavior: "game-over",
        },
      }),
    ]),
  );

  await page.reload();
  await expect(previewHost).toHaveAttribute(
    "data-arcade-timer-ms",
    /^[1-4][0-9]{4}$/,
  );
});

test("Chatty changes arcade difficulty for a Pixi catch/avoid game", async ({
  page,
}) => {
  const email = `pixi-chatty-arcade-difficulty-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  const dialog = page.getByRole("dialog", { name: /start a new game/i });
  await dialog
    .getByLabel(/starter idea/i)
    .fill("catch falling stars and avoid rocks");
  await dialog.getByRole("button", { name: /see plan/i }).click();
  await dialog.getByLabel(/game name/i).fill("Hard Star Catcher");
  await dialog.getByRole("button", { name: /make it/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/, gameRouteTimeout);
  const projectId = page.url().split("/").at(-1)!;

  const sessionMarker = page.getByTestId("editor-session-id");
  await expect(sessionMarker).toHaveAttribute("data-session-id", /\S+/);
  const sessionId = (await sessionMarker.getAttribute("data-session-id"))!;

  const previewHost = page.getByTestId("game-engine-canvas-host");
  await expect(previewHost).toHaveAttribute("data-arcade-score", "0");

  const chatty = page.getByTestId("editor-chatty-pane");
  await chatty.getByLabel("Message Chatty").fill("Make the arcade harder");
  await chatty.getByRole("button", { name: "Send" }).click();

  await expect(
    chatty.getByText("I made the arcade difficulty harder.", {
      exact: true,
    }),
  ).toBeVisible();

  const { data: interaction } = await adminClient()
    .from("ai_interactions")
    .select("session_id, response_disposition")
    .eq("prompt_text", "Make the arcade harder")
    .order("created_at", { ascending: false })
    .limit(1)
    .single();
  expect(interaction).toMatchObject({
    session_id: sessionId,
    response_disposition: "accepted",
  });

  const document = await loadCurrentGameDocument(projectId);
  expect(document.systems).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        id: "arcade-loop",
        difficulty: {
          preset: "hard",
          speedMultiplier: 1.25,
          spawnRateMultiplier: 1.25,
        },
      }),
    ]),
  );

  await page.reload();
  await expect(previewHost).toHaveAttribute("data-arcade-score", "0");
});

test("Chatty adds one simultaneous hazard for a Pixi catch/avoid game", async ({
  page,
}) => {
  const email = `pixi-chatty-arcade-density-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  const dialog = page.getByRole("dialog", { name: /start a new game/i });
  await dialog
    .getByLabel(/starter idea/i)
    .fill("catch falling stars and avoid rocks");
  await dialog.getByRole("button", { name: /see plan/i }).click();
  await dialog.getByLabel(/game name/i).fill("Busy Star Catcher");
  await dialog.getByRole("button", { name: /make it/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/, gameRouteTimeout);
  const projectId = page.url().split("/").at(-1)!;

  const sessionMarker = page.getByTestId("editor-session-id");
  await expect(sessionMarker).toHaveAttribute("data-session-id", /\S+/);
  const sessionId = (await sessionMarker.getAttribute("data-session-id"))!;
  const before = await loadCurrentGameDocument(projectId);
  const beforeArcade = before.systems?.find(
    (system) => system.id === "arcade-loop",
  );
  expect(beforeArcade?.hazards?.poolCapacity).toBe(5);

  const chatty = page.getByTestId("editor-chatty-pane");
  await chatty.getByLabel("Message Chatty").fill("Add more hazards");
  await chatty.getByRole("button", { name: "Send" }).click();

  await expect(
    chatty.getByText("I made one more hazard appear at the same time.", {
      exact: true,
    }),
  ).toBeVisible();

  const { data: interaction } = await adminClient()
    .from("ai_interactions")
    .select("session_id, response_disposition")
    .eq("prompt_text", "Add more hazards")
    .order("created_at", { ascending: false })
    .limit(1)
    .single();
  expect(interaction).toMatchObject({
    session_id: sessionId,
    response_disposition: "accepted",
  });

  const document = await loadCurrentGameDocument(projectId);
  const arcade = document.systems?.find(
    (system) => system.id === "arcade-loop",
  );
  expect(arcade?.difficulty).toEqual(beforeArcade?.difficulty);
  expect(arcade?.hazards?.types).toEqual(beforeArcade?.hazards?.types);
  expect(arcade?.hazards?.tuning).toEqual({
    ...beforeArcade?.hazards?.tuning,
    maxConcurrent: 3,
  });

  await page.reload();
  const persisted = await loadCurrentGameDocument(projectId);
  expect(
    persisted.systems?.find((system) => system.id === "arcade-loop")?.hazards
      ?.tuning?.maxConcurrent,
  ).toBe(3);
});

test("Chatty changes only hazard spawn frequency for a Pixi catch/avoid game", async ({
  page,
}) => {
  const email = `pixi-chatty-arcade-frequency-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  const dialog = page.getByRole("dialog", { name: /start a new game/i });
  await dialog
    .getByLabel(/starter idea/i)
    .fill("catch falling stars and avoid rocks");
  await dialog.getByRole("button", { name: /see plan/i }).click();
  await dialog.getByLabel(/game name/i).fill("Frequent Star Catcher");
  await dialog.getByRole("button", { name: /make it/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/, gameRouteTimeout);
  const projectId = page.url().split("/").at(-1)!;

  const sessionMarker = page.getByTestId("editor-session-id");
  await expect(sessionMarker).toHaveAttribute("data-session-id", /\S+/);
  const sessionId = (await sessionMarker.getAttribute("data-session-id"))!;
  const before = await loadCurrentGameDocument(projectId);
  const beforeArcade = before.systems?.find(
    (system) => system.id === "arcade-loop",
  );

  const chatty = page.getByTestId("editor-chatty-pane");
  await chatty.getByLabel("Message Chatty").fill("Spawn hazards more often");
  await chatty.getByRole("button", { name: "Send" }).click();

  await expect(
    chatty.getByText("I made hazards spawn more often.", { exact: true }),
  ).toBeVisible();

  const { data: interaction } = await adminClient()
    .from("ai_interactions")
    .select("session_id, response_disposition")
    .eq("prompt_text", "Spawn hazards more often")
    .order("created_at", { ascending: false })
    .limit(1)
    .single();
  expect(interaction).toMatchObject({
    session_id: sessionId,
    response_disposition: "accepted",
  });

  const document = await loadCurrentGameDocument(projectId);
  const arcade = document.systems?.find(
    (system) => system.id === "arcade-loop",
  );
  expect(arcade?.difficulty).toEqual(beforeArcade?.difficulty);
  expect(arcade?.hazards?.types).toEqual(beforeArcade?.hazards?.types);
  expect(arcade?.hazards?.tuning).toEqual({
    ...beforeArcade?.hazards?.tuning,
    frequencyMultiplier: 1.1,
  });

  await page.reload();
  const persisted = await loadCurrentGameDocument(projectId);
  expect(
    persisted.systems?.find((system) => system.id === "arcade-loop")?.hazards
      ?.tuning?.frequencyMultiplier,
  ).toBe(1.1);
});

test("Chatty changes only one named hazard speed for a Pixi catch/avoid game", async ({
  page,
}) => {
  const email = `pixi-chatty-arcade-named-speed-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  const dialog = page.getByRole("dialog", { name: /start a new game/i });
  await dialog
    .getByLabel(/starter idea/i)
    .fill("catch falling stars and avoid rocks");
  await dialog.getByRole("button", { name: /see plan/i }).click();
  await dialog.getByLabel(/game name/i).fill("Slow Rock Star Catcher");
  await dialog.getByRole("button", { name: /make it/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/, gameRouteTimeout);
  const projectId = page.url().split("/").at(-1)!;

  const sessionMarker = page.getByTestId("editor-session-id");
  await expect(sessionMarker).toHaveAttribute("data-session-id", /\S+/);
  const sessionId = (await sessionMarker.getAttribute("data-session-id"))!;
  const before = await loadCurrentGameDocument(projectId);
  const beforeArcade = before.systems?.find(
    (system) => system.id === "arcade-loop",
  );
  const hazardType = beforeArcade?.hazards?.types?.[0];
  if (!hazardType?.id || !hazardType.label) {
    throw new Error("Expected a configured named hazard type.");
  }
  const prompt = `Make the ${hazardType.label.toLowerCase()} slower`;

  const chatty = page.getByTestId("editor-chatty-pane");
  await chatty.getByLabel("Message Chatty").fill(prompt);
  await chatty.getByRole("button", { name: "Send" }).click();

  await expect(
    chatty.getByText(`I made ${hazardType.label} move slower.`, {
      exact: true,
    }),
  ).toBeVisible();

  const { data: interaction } = await adminClient()
    .from("ai_interactions")
    .select("session_id, response_disposition")
    .eq("prompt_text", prompt)
    .order("created_at", { ascending: false })
    .limit(1)
    .single();
  expect(interaction).toMatchObject({
    session_id: sessionId,
    response_disposition: "accepted",
  });

  const document = await loadCurrentGameDocument(projectId);
  const arcade = document.systems?.find(
    (system) => system.id === "arcade-loop",
  );
  expect(arcade?.difficulty).toEqual(beforeArcade?.difficulty);
  expect(arcade?.hazards?.types).toEqual(beforeArcade?.hazards?.types);
  expect(arcade?.hazards?.tuning).toEqual({
    ...beforeArcade?.hazards?.tuning,
    types: { [hazardType.id]: { speedMultiplier: 0.9 } },
  });

  await page.reload();
  const persisted = await loadCurrentGameDocument(projectId);
  expect(
    persisted.systems?.find((system) => system.id === "arcade-loop")?.hazards
      ?.tuning?.types,
  ).toEqual({ [hazardType.id]: { speedMultiplier: 0.9 } });
});

test("Chatty changes only one named hazard motion for a semantic dodge/collect game", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const email = `pixi-chatty-arcade-named-motion-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  const dialog = page.getByRole("dialog", { name: /start a new game/i });
  await dialog
    .getByLabel(/starter idea/i)
    .fill(
      "Make a snowy mountain game where a sled courier collects lantern tokens and dodges snow clumps",
    );
  await dialog.getByRole("button", { name: /see plan/i }).click();
  await dialog.getByLabel(/game name/i).fill("Weaving Snow Run");
  await dialog.getByRole("button", { name: /make it/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/, { timeout: 45_000 });
  const projectId = page.url().split("/").at(-1)!;

  const sessionMarker = page.getByTestId("editor-session-id");
  await expect(sessionMarker).toHaveAttribute("data-session-id", /\S+/);
  const sessionId = (await sessionMarker.getAttribute("data-session-id"))!;
  const before = await loadCurrentGameDocument(projectId);
  const beforeArcade = before.systems?.find(
    (system) => system.id === "arcade-loop",
  );
  const hazardType = beforeArcade?.hazards?.types?.[0];
  if (!hazardType?.id || !hazardType.label) {
    throw new Error("Expected a configured named hazard type.");
  }
  const prompt = `Make the ${hazardType.label.toLowerCase()} zigzag`;

  const chatty = page.getByTestId("editor-chatty-pane");
  await chatty.getByLabel("Message Chatty").fill(prompt);
  await chatty.getByRole("button", { name: "Send" }).click();

  await expect(
    chatty.getByText(`I made ${hazardType.label} move in a gentle weave.`, {
      exact: true,
    }),
  ).toBeVisible();

  const { data: interaction } = await adminClient()
    .from("ai_interactions")
    .select("session_id, response_disposition")
    .eq("prompt_text", prompt)
    .order("created_at", { ascending: false })
    .limit(1)
    .single();
  expect(interaction).toMatchObject({
    session_id: sessionId,
    response_disposition: "accepted",
  });

  const document = await loadCurrentGameDocument(projectId);
  const arcade = document.systems?.find(
    (system) => system.id === "arcade-loop",
  );
  expect(arcade?.difficulty).toEqual(beforeArcade?.difficulty);
  expect(arcade?.hazards?.types).toEqual(beforeArcade?.hazards?.types);
  expect(arcade?.hazards?.tuning).toEqual({
    ...beforeArcade?.hazards?.tuning,
    types: {
      ...beforeArcade?.hazards?.tuning?.types,
      [hazardType.id]: {
        ...beforeArcade?.hazards?.tuning?.types?.[hazardType.id],
        motionProfiles: ["straight", "weave"],
      },
    },
  });

  await page.reload();
  const persisted = await loadCurrentGameDocument(projectId);
  expect(
    persisted.systems?.find((system) => system.id === "arcade-loop")?.hazards
      ?.tuning?.types?.[hazardType.id]?.motionProfiles,
  ).toEqual(["straight", "weave"]);
});

test("Chatty increases only one existing hazard type's abundance", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const email = `pixi-chatty-arcade-abundance-${randomUUID()}@fms.local`;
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
  await dialog.getByRole("button", { name: /make it/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/, { timeout: 45_000 });
  const projectId = page.url().split("/").at(-1)!;

  const sessionMarker = page.getByTestId("editor-session-id");
  await expect(sessionMarker).toHaveAttribute("data-session-id", /\S+/);
  const sessionId = (await sessionMarker.getAttribute("data-session-id"))!;
  const before = await loadCurrentGameDocument(projectId);
  const beforeArcade = before.systems?.find(
    (system) => system.id === "arcade-loop",
  );
  const targetType = beforeArcade?.hazards?.types?.find(
    (type) => type.label === "Burnt Toast",
  );
  if (!targetType?.id) {
    throw new Error("Expected the semantic starter's Burnt Toast hazard type.");
  }
  const prompt = "Add more burnt toast";

  const chatty = page.getByTestId("editor-chatty-pane");
  await chatty.getByLabel("Message Chatty").fill(prompt);
  await chatty.getByRole("button", { name: "Send" }).click();

  await expect(
    chatty.getByText("I added more Burnt Toast.", { exact: true }),
  ).toBeVisible();

  const { data: interaction } = await adminClient()
    .from("ai_interactions")
    .select("session_id, response_disposition")
    .eq("prompt_text", prompt)
    .order("created_at", { ascending: false })
    .limit(1)
    .single();
  expect(interaction).toMatchObject({
    session_id: sessionId,
    response_disposition: "accepted",
  });

  const document = await loadCurrentGameDocument(projectId);
  const arcade = document.systems?.find(
    (system) => system.id === "arcade-loop",
  );
  expect(arcade?.difficulty).toEqual(beforeArcade?.difficulty);
  expect(arcade?.hazards?.types).toEqual(beforeArcade?.hazards?.types);
  expect(arcade?.hazards?.tuning).toEqual({
    ...beforeArcade?.hazards?.tuning,
    types: {
      ...beforeArcade?.hazards?.tuning?.types,
      [targetType.id]: { spawnWeight: 2 },
    },
  });

  await page.reload();
  const persisted = await loadCurrentGameDocument(projectId);
  expect(
    persisted.systems?.find((system) => system.id === "arcade-loop")?.hazards
      ?.tuning?.types?.[targetType.id]?.spawnWeight,
  ).toBe(2);
});

test("Chatty adds an arcade checkpoint for a Pixi catch/avoid game", async ({
  page,
}) => {
  const email = `pixi-chatty-arcade-checkpoint-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  const dialog = page.getByRole("dialog", { name: /start a new game/i });
  await dialog
    .getByLabel(/starter idea/i)
    .fill("catch falling stars and avoid rocks");
  await dialog.getByRole("button", { name: /see plan/i }).click();
  await dialog.getByLabel(/game name/i).fill("Checkpoint Star Catcher");
  await dialog.getByRole("button", { name: /make it/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/, gameRouteTimeout);
  const projectId = page.url().split("/").at(-1)!;

  const sessionMarker = page.getByTestId("editor-session-id");
  await expect(sessionMarker).toHaveAttribute("data-session-id", /\S+/);
  const sessionId = (await sessionMarker.getAttribute("data-session-id"))!;

  const chatty = page.getByTestId("editor-chatty-pane");
  await chatty.getByLabel("Message Chatty").fill("Add a checkpoint");
  await chatty.getByRole("button", { name: "Send" }).click();

  await expect(
    chatty.getByText("I added an arcade checkpoint.", { exact: true }),
  ).toBeVisible();

  const { data: interaction } = await adminClient()
    .from("ai_interactions")
    .select("session_id, response_disposition")
    .eq("prompt_text", "Add a checkpoint")
    .order("created_at", { ascending: false })
    .limit(1)
    .single();
  expect(interaction).toMatchObject({
    session_id: sessionId,
    response_disposition: "accepted",
  });

  const document = await loadCurrentGameDocument(projectId);
  expect(document.systems).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        id: "arcade-loop",
        checkpoints: { enabled: true },
      }),
    ]),
  );
  expect(document.scenes?.[0]?.entities).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        id: "arcade-checkpoint-01",
        components: expect.objectContaining({
          checkpoint: {
            checkpointId: "arcade-checkpoint-01",
            spawnId: "arcade-checkpoint-spawn-01",
          },
        }),
      }),
    ]),
  );

  await page.reload();
  await expect(page.getByTestId("game-engine-canvas-host")).toHaveAttribute(
    "data-arcade-score",
    "0",
  );
});

test("Chatty adds a key-door quest for a Pixi story game", async ({ page }) => {
  const email = `pixi-chatty-key-door-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  const dialog = page.getByRole("dialog", { name: /start a new game/i });
  await dialog
    .getByLabel(/starter idea/i)
    .fill("make a story game about a dragon who lost its fire");
  await dialog.getByRole("button", { name: /see plan/i }).click();
  await dialog.getByLabel(/game name/i).fill("Dragon Fire");
  await dialog.getByRole("button", { name: /make it/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/, gameRouteTimeout);
  const projectId = page.url().split("/").at(-1)!;

  const sessionMarker = page.getByTestId("editor-session-id");
  await expect(sessionMarker).toHaveAttribute("data-session-id", /\S+/);
  const sessionId = (await sessionMarker.getAttribute("data-session-id"))!;

  const chatty = page.getByTestId("editor-chatty-pane");
  await chatty
    .getByLabel("Message Chatty")
    .fill("Add a key and locked door quest");
  await chatty.getByRole("button", { name: "Send" }).click();

  await expect(
    chatty.getByText("I added a key-door quest.", { exact: true }),
  ).toBeVisible();

  const { data: interaction } = await adminClient()
    .from("ai_interactions")
    .select("session_id, response_disposition")
    .eq("prompt_text", "Add a key and locked door quest")
    .order("created_at", { ascending: false })
    .limit(1)
    .single();
  expect(interaction).toMatchObject({
    session_id: sessionId,
    response_disposition: "accepted",
  });

  const document = await loadCurrentGameDocument(projectId);
  expect(document.inventory?.items).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        id: "quest-key-01",
        name: "Quest Key",
      }),
    ]),
  );
  expect(document.scenes?.[0]?.entities).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        id: "key-pickup-01",
        components: expect.objectContaining({
          inventoryPickup: { itemId: "quest-key-01" },
        }),
      }),
      expect.objectContaining({
        id: "story-goal",
        components: expect.objectContaining({
          visual: expect.objectContaining({
            mode: "asset",
            assetId: "signpost-01",
          }),
          goal: expect.objectContaining({
            requiredItemId: "quest-key-01",
            lockedPrompt: "The locked gate needs the Quest Key.",
            successPrompt: "You opened the locked gate.",
          }),
        }),
      }),
    ]),
  );

  await page.reload();
  await expect(page.getByTestId("game-engine-canvas-host")).toHaveAttribute(
    "data-player-speed",
    "220",
  );
});

test("Chatty places a shared catalog decoration for a Pixi story game", async ({
  page,
}) => {
  const email = `pixi-chatty-catalog-decoration-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  const dialog = page.getByRole("dialog", { name: /start a new game/i });
  await dialog
    .getByLabel(/starter idea/i)
    .fill("a fairy adventure where i save a lost teddy bear");
  await dialog.getByRole("button", { name: /see plan/i }).click();
  await dialog.getByLabel(/game name/i).fill("Mushroom Grove");
  await dialog.getByRole("button", { name: /make it/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/, gameRouteTimeout);
  const projectId = page.url().split("/").at(-1)!;

  const sessionMarker = page.getByTestId("editor-session-id");
  await expect(sessionMarker).toHaveAttribute("data-session-id", /\S+/);
  const sessionId = (await sessionMarker.getAttribute("data-session-id"))!;

  const chatty = page.getByTestId("editor-chatty-pane");
  await chatty
    .getByLabel("Message Chatty")
    .fill("Place a mushroom decoration in the forest");
  await chatty.getByRole("button", { name: "Send" }).click();

  await expect(
    chatty.getByText("I added a mushroom decoration.", { exact: true }),
  ).toBeVisible();

  const { data: interaction } = await adminClient()
    .from("ai_interactions")
    .select("session_id, response_disposition")
    .eq("prompt_text", "Place a mushroom decoration in the forest")
    .order("created_at", { ascending: false })
    .limit(1)
    .single();
  expect(interaction).toMatchObject({
    session_id: sessionId,
    response_disposition: "accepted",
  });

  const document = await loadCurrentGameDocument(projectId);
  expect(document.assets).toEqual(
    expect.arrayContaining([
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
        id: "mushroom-cluster-01-decoration-01",
        kind: "decoration",
        components: expect.objectContaining({
          visual: {
            mode: "asset",
            assetId: "mushroom-cluster-01",
            opacity: 1,
          },
          transform: expect.objectContaining({
            size: { width: 48, height: 40 },
          }),
        }),
      }),
    ]),
  );
});

test("Chatty swaps the player avatar to a shared catalog character for a Pixi story game", async ({
  page,
}) => {
  const email = `pixi-chatty-player-avatar-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  const dialog = page.getByRole("dialog", { name: /start a new game/i });
  await dialog
    .getByLabel(/starter idea/i)
    .fill("a fairy adventure where i save a lost teddy bear");
  await dialog.getByRole("button", { name: /see plan/i }).click();
  await dialog.getByLabel(/game name/i).fill("Avatar Grove");
  await dialog.getByRole("button", { name: /make it/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/, gameRouteTimeout);
  const projectId = page.url().split("/").at(-1)!;

  const sessionMarker = page.getByTestId("editor-session-id");
  await expect(sessionMarker).toHaveAttribute("data-session-id", /\S+/);
  const sessionId = (await sessionMarker.getAttribute("data-session-id"))!;

  const chatty = page.getByTestId("editor-chatty-pane");
  await chatty
    .getByLabel("Message Chatty")
    .fill("Change the player avatar to a girl");
  await chatty.getByRole("button", { name: "Send" }).click();

  await expect(
    chatty.getByText("I changed the player avatar to the girl avatar.", {
      exact: true,
    }),
  ).toBeVisible();

  const { data: interaction } = await adminClient()
    .from("ai_interactions")
    .select("session_id, response_disposition")
    .eq("prompt_text", "Change the player avatar to a girl")
    .order("created_at", { ascending: false })
    .limit(1)
    .single();
  expect(interaction).toMatchObject({
    session_id: sessionId,
    response_disposition: "accepted",
  });

  const document = await loadCurrentGameDocument(projectId);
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
    ]),
  );
  expect(document.scenes?.[0]?.entities).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        id: "player",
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
        id: "helper-npc",
        components: expect.objectContaining({
          visual: expect.objectContaining({
            mode: "asset",
            assetId: "hero-sprite",
          }),
        }),
      }),
    ]),
  );

  await page.reload();
  await expect(page.getByTestId("game-engine-canvas-host")).toHaveAttribute(
    "data-player-speed",
    "220",
  );
});

test("Chatty adds bounded guide support text for a key-door game", async ({
  page,
}) => {
  const email = `pixi-chatty-key-door-support-${randomUUID()}@fms.local`;
  await signUpAndOnboard(page, email);

  await page.goto("/my-games");
  await page.getByRole("button", { name: /new game/i }).click();
  const dialog = page.getByRole("dialog", { name: /start a new game/i });
  await dialog
    .getByLabel(/starter idea/i)
    .fill(
      "make a fairy quest where I find a silver key and open the garden gate",
    );
  await dialog.getByRole("button", { name: /see plan/i }).click();
  await dialog.getByLabel(/game name/i).fill("Garden Key");
  await dialog.getByRole("button", { name: /make it/i }).click();
  await expect(page).toHaveURL(/\/games\/[0-9a-f-]+$/, gameRouteTimeout);
  const projectId = page.url().split("/").at(-1)!;

  const sessionMarker = page.getByTestId("editor-session-id");
  await expect(sessionMarker).toHaveAttribute("data-session-id", /\S+/);
  const sessionId = (await sessionMarker.getAttribute("data-session-id"))!;

  const chatty = page.getByTestId("editor-chatty-pane");
  await chatty
    .getByLabel("Message Chatty")
    .fill("Add a guide hint for the key door");
  await chatty.getByRole("button", { name: "Send" }).click();

  await expect(
    chatty.getByText("I added a short guide hint.", { exact: true }),
  ).toBeVisible();

  const { data: interaction } = await adminClient()
    .from("ai_interactions")
    .select("session_id, response_disposition, edit_delta")
    .eq("prompt_text", "Add a guide hint for the key door")
    .order("created_at", { ascending: false })
    .limit(1)
    .single();
  expect(interaction).toMatchObject({
    session_id: sessionId,
    response_disposition: "accepted",
  });
  expect(JSON.stringify(interaction?.edit_delta)).not.toContain(
    "Look for the Silver Key",
  );

  const document = await loadCurrentGameDocument(projectId);
  const guide = document.scenes?.[0]?.entities?.find(
    (entity) => entity.id === "key-door-guide",
  );
  expect(guide?.components?.dialogue?.lines).toEqual([
    "Look for the Silver Key before the Garden Gate.",
    "Bring it back to open the Garden Gate.",
  ]);
  expect(guide?.components?.dialogue?.lines?.length).toBeLessThanOrEqual(3);
  expect(
    guide?.components?.dialogue?.lines?.every((line) => line.length <= 80),
  ).toBe(true);

  await page.reload();
  await expect(page.getByTestId("game-engine-canvas-host")).toHaveAttribute(
    "data-player-speed",
    "220",
  );
});
