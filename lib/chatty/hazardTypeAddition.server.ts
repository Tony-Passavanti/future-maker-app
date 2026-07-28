import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { filterChattyPrompt } from "@/lib/chatty/promptFilter";
import { activeScopesForChild } from "@/lib/consent/activeScopes";
import type { SharedAssetCatalogEntry } from "@/lib/game-engine/assetCatalog";
import {
  copySharedCatalogAssetToManifest,
  findSharedAssetCatalogEntries,
  resolveSharedAssetCatalogEntry,
} from "@/lib/game-engine/assets";
import { normalizeGameDocument } from "@/lib/game-engine/document";
import { parseDomainOperationEnvelope } from "@/lib/game-engine/domainOperations";
import { ARCADE_HAZARD_CONCURRENCY_BY_DIFFICULTY } from "@/lib/game-engine/runtime";
import {
  createTrustedYoungArcadeHazardTypeAdditionBaseline,
  saveGameDocumentForUser,
} from "@/lib/game-engine/saveDocument";
import {
  SEMANTIC_ASSET_EMBEDDING_DIMENSIONS,
  SEMANTIC_ASSET_EMBEDDING_MODEL,
} from "@/lib/game-engine/semantic-assets/catalogIndex";
import { embedSemanticSlotDescription } from "@/lib/game-engine/semantic-assets/embeddings";
import { createOpenAiEmbeddingClient } from "@/lib/game-engine/semantic-assets/embeddings.server";
import { loadGeneratedSemanticAssetIndex } from "@/lib/game-engine/semantic-assets/generatedIndex.server";
import { resolveSemanticHazardAsset } from "@/lib/game-engine/semantic-assets/resolveAssetSet";
import type {
  ArcadeHazardConfiguration,
  ArcadeHazardType,
  ArcadeDifficultyPreset,
  GameDocument,
  GameAsset,
  GameEntity,
} from "@/lib/game-engine/types";
import {
  type StarterChildProfile,
  validatedStarterAgeBandFromChild,
} from "@/lib/starter-prompts/ageBand";

import { hazardLabelIdentity } from "./hazardLabelIdentity";

export type ResolveHazardTypeAsset = (input: {
  descriptionTerms: readonly string[];
  excludedCatalogEntryIds: ReadonlySet<string>;
}) => Promise<SharedAssetCatalogEntry | null>;

export const resolveRuntimeHazardTypeAsset: ResolveHazardTypeAsset = async ({
  descriptionTerms,
  excludedCatalogEntryIds,
}) => {
  if (process.env.FMS_FAKE_SEMANTIC_ASSET_EMBEDDINGS === "snowy-anchor") {
    const fixture = resolveSharedAssetCatalogEntry("jungle-vine-loop");
    return excludedCatalogEntryIds.has(fixture.id) ? null : fixture;
  }
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) return null;
  const index = loadGeneratedSemanticAssetIndex();
  const embeddingClient = createOpenAiEmbeddingClient({
    apiKey,
    model: SEMANTIC_ASSET_EMBEDDING_MODEL,
    dimensions: SEMANTIC_ASSET_EMBEDDING_DIMENSIONS,
  });
  const description = {
    description: descriptionTerms[0]!,
    synonyms: descriptionTerms.slice(1),
    visualQualifiers: [],
  };
  const queryVector = await embedSemanticSlotDescription(
    description,
    embeddingClient,
  );
  return resolveSemanticHazardAsset({
    description,
    catalog: findSharedAssetCatalogEntries({
      role: "hazard",
      styleContract: "pixi-overhead-arcade-v1",
    }),
    vectorsByCatalogEntryId: new Map(
      index.entries.map((entry) => [entry.catalogEntryId, entry.vector]),
    ),
    queryVector,
    excludedCatalogEntryIds,
  }).selected;
};

export async function addHazardTypeToSavedGame({
  admin,
  userClient,
  authUserId,
  activeChildId,
  projectId,
  expectedVersionId,
  authoritativeDocument,
  descriptionTerms,
  resolveAsset,
}: {
  admin: SupabaseClient;
  userClient: SupabaseClient;
  authUserId: string;
  activeChildId: string;
  projectId: string;
  expectedVersionId: string | null;
  authoritativeDocument: GameDocument;
  descriptionTerms: readonly string[];
  resolveAsset: ResolveHazardTypeAsset;
}): Promise<
  | {
      ok: true;
      changed: true;
      document: GameDocument;
      versionId: string;
      version: number;
      label: string;
      resultingHazardTypeCount: number;
    }
  | {
      ok: true;
      changed: false;
      document: GameDocument;
      guidance: string;
    }
  | { ok: false; error: string }
> {
  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || userData.user?.id !== authUserId) {
    return { ok: false, error: "Not authenticated." };
  }
  const activeScopes = await activeScopesForChild(admin, activeChildId);
  if (!activeScopes.has("ai_logging")) {
    return {
      ok: false,
      error: "Chatty is disabled until AI logging consent is granted.",
    };
  }
  const { data: childProfile, error: childProfileError } = await admin
    .from("child_profiles")
    .select("age_bracket, birth_year")
    .eq("id", activeChildId)
    .maybeSingle();
  const ageBand =
    !childProfileError && childProfile
      ? validatedStarterAgeBandFromChild(childProfile as StarterChildProfile)
      : null;
  if (!ageBand) {
    return { ok: false, error: "Could not verify this game's age settings." };
  }

  const parsed = parseDomainOperationEnvelope({
    schemaVersion: 1,
    operations: [{ type: "add-arcade-hazard-type", descriptionTerms }],
  });
  if (!parsed.ok) {
    return { ok: false, error: "Please describe one new hazard to add." };
  }
  const operation = parsed.envelope.operations[0];
  if (operation?.type !== "add-arcade-hazard-type") {
    return { ok: false, error: "Please describe one new hazard to add." };
  }
  if (!filterChattyPrompt(operation.descriptionTerms.join(" ")).allowed) {
    return {
      ok: false,
      error: "I couldn't add that hazard. Your game is unchanged.",
    };
  }

  const arcade = findArcadeHazards(authoritativeDocument);
  if (!arcade) {
    return { ok: false, error: "This game cannot add hazard types yet." };
  }
  if (arcade.hazards.types.length >= 3) {
    return {
      ok: true,
      changed: false,
      document: authoritativeDocument,
      guidance: "This game already has the maximum of three hazard types.",
    };
  }

  const label = toTitleLabel(operation.descriptionTerms[0]!);
  if (
    arcade.hazards.types.some(
      (type) => hazardLabelIdentity(type.label) === hazardLabelIdentity(label),
    )
  ) {
    return {
      ok: true,
      changed: false,
      document: authoritativeDocument,
      guidance: `${label} is already a hazard type. Try asking to add more hazards instead.`,
    };
  }

  const configuredHazardAssets = configuredHazardAssetUsage(
    authoritativeDocument,
    arcade.hazards,
  );
  const excludedCatalogEntryIds = configuredHazardAssets.catalogEntryIds;
  let selectedAsset: SharedAssetCatalogEntry | null;
  try {
    selectedAsset = await resolveAsset({
      descriptionTerms: operation.descriptionTerms,
      excludedCatalogEntryIds,
    });
  } catch {
    return {
      ok: false,
      error: "I couldn't add that hazard right now. Your game is unchanged.",
    };
  }
  if (
    !selectedAsset ||
    excludedCatalogEntryIds.has(selectedAsset.id) ||
    selectedAsset.assetIds.some((assetId) =>
      configuredHazardAssets.visualAssetIds.has(assetId),
    ) ||
    selectedAsset.usageEligibility !== "internal-prototype" ||
    selectedAsset.styleContract !== "pixi-overhead-arcade-v1" ||
    !selectedAsset.roles.includes("hazard") ||
    selectedAsset.assetIds.length === 0
  ) {
    return {
      ok: false,
      error:
        "I couldn't find a distinct matching hazard. Your game is unchanged.",
    };
  }
  if (!manifestCanAcceptCatalogAsset(authoritativeDocument, selectedAsset)) {
    return {
      ok: false,
      error: "I couldn't add that hazard right now. Your game is unchanged.",
    };
  }

  let candidate: GameDocument | null;
  try {
    candidate = buildHazardTypeAdditionDocument({
      document: authoritativeDocument,
      selectedAsset,
      label,
      youngProfile: ageBand === "5-7",
    });
  } catch {
    candidate = null;
  }
  if (!candidate) {
    return {
      ok: false,
      error: "I couldn't add that hazard right now. Your game is unchanged.",
    };
  }
  const normalized = normalizeGameDocument(candidate);
  if (!normalized.ok) {
    return {
      ok: false,
      error: "I couldn't add that hazard right now. Your game is unchanged.",
    };
  }
  const saved = await saveGameDocumentForUser(admin, {
    authUserId,
    activeChildId,
    projectId,
    expectedVersionId,
    document: normalized.document,
    trustedYoungArcadeHazardTypeAdditionBaseline:
      createTrustedYoungArcadeHazardTypeAdditionBaseline(normalized.document),
  });
  if (!saved.ok) return saved;
  return {
    ok: true,
    changed: true,
    document: saved.document,
    versionId: saved.versionId,
    version: saved.version,
    label,
    resultingHazardTypeCount:
      findArcadeHazards(saved.document)?.hazards.types.length ?? 0,
  };
}

function buildHazardTypeAdditionDocument({
  document,
  selectedAsset,
  label,
  youngProfile,
}: {
  document: GameDocument;
  selectedAsset: SharedAssetCatalogEntry;
  label: string;
  youngProfile: boolean;
}): GameDocument | null {
  const candidate = structuredClone(document);
  const arcade = findArcadeHazards(candidate);
  if (!arcade) return null;
  const sourceMember = arcade.hazards.pool[0];
  const sourceType = sourceMember
    ? arcade.hazards.types.find((type) => type.id === sourceMember.hazardTypeId)
    : undefined;
  const sourceLocation = sourceMember
    ? findEntityLocation(candidate, sourceMember.entityId)
    : undefined;
  if (!sourceMember || !sourceType || !sourceLocation) return null;
  const sourceEntity = sourceLocation.entity;
  const sourceScene = sourceLocation.scene;
  const previousEffectiveConcurrency =
    effectiveConfiguredHazardConcurrency(arcade);
  const geometryScale = youngProfile ? 0.82 : 1;
  const selectedSize = {
    width: Math.max(
      8,
      Math.round(selectedAsset.defaultSize.width * geometryScale),
    ),
    height: Math.max(
      8,
      Math.round(selectedAsset.defaultSize.height * geometryScale),
    ),
  };
  const hazardTypeId = uniqueId(
    `${slugify(selectedAsset.id)}-type`,
    new Set(arcade.hazards.types.map((type) => type.id)),
  );
  const newType: ArcadeHazardType = {
    ...structuredClone(sourceType),
    id: hazardTypeId,
    label,
    spawnWeight: 1,
  };
  arcade.hazards.types.push(newType);

  if (arcade.hazards.pool.length < 5) {
    if (!sizeFitsScene(selectedSize, sourceScene)) return null;
    const entityId = uniqueId(
      `${slugify(selectedAsset.id)}-hazard`,
      new Set(
        candidate.scenes.flatMap((scene) =>
          scene.entities.map((entity) => entity.id),
        ),
      ),
    );
    const entity = applyCatalogAssetToHazardEntity(
      {
        ...structuredClone(sourceEntity),
        id: entityId,
        components: {
          ...structuredClone(sourceEntity.components),
          spawner: sourceEntity.components.spawner
            ? {
                ...structuredClone(sourceEntity.components.spawner),
                seed: `${sourceEntity.components.spawner.seed}-${entityId}`,
              }
            : undefined,
        },
      },
      selectedAsset,
      label,
      geometryScale,
    );
    sourceScene.entities.push(entity);
    arcade.hazards.pool.push({ entityId, hazardTypeId });
    arcade.hazards.poolCapacity = arcade.hazards.pool.length;
    if (
      effectiveConfiguredHazardConcurrency(arcade) >
      previousEffectiveConcurrency
    ) {
      arcade.hazards.tuning = {
        ...arcade.hazards.tuning,
        maxConcurrent: previousEffectiveConcurrency,
      };
    }
  } else {
    const counts = hazardPoolCounts(arcade.hazards);
    const donorIndex = [...arcade.hazards.pool]
      .map((member, index) => ({ member, index }))
      .reverse()
      .find(({ member }) => (counts.get(member.hazardTypeId) ?? 0) > 1)?.index;
    if (donorIndex === undefined) return null;
    const donor = arcade.hazards.pool[donorIndex]!;
    donor.hazardTypeId = hazardTypeId;
    const donorLocation = findEntityLocation(candidate, donor.entityId);
    if (!donorLocation) return null;
    if (!sizeFitsScene(selectedSize, donorLocation.scene)) return null;
    donorLocation.scene.entities[donorLocation.entityIndex] =
      applyCatalogAssetToHazardEntity(
        donorLocation.entity,
        selectedAsset,
        label,
        geometryScale,
      );
  }
  candidate.assets = copySharedCatalogAssetToManifest(
    candidate.assets,
    selectedAsset.id,
  );
  return candidate;
}

function findArcadeHazards(document: GameDocument):
  | {
      hazards: ArcadeHazardConfiguration;
      difficultyPreset: ArcadeDifficultyPreset;
    }
  | undefined {
  const arcade = document.systems.find(
    (system) => system.id === "arcade-loop" && system.enabled,
  );
  return arcade?.id === "arcade-loop" && arcade.hazards
    ? {
        hazards: arcade.hazards,
        difficultyPreset: arcade.difficulty?.preset ?? "normal",
      }
    : undefined;
}

function effectiveConfiguredHazardConcurrency(arcade: {
  hazards: ArcadeHazardConfiguration;
  difficultyPreset: ArcadeDifficultyPreset;
}): number {
  return Math.min(
    arcade.hazards.poolCapacity,
    arcade.hazards.tuning?.maxConcurrent ??
      ARCADE_HAZARD_CONCURRENCY_BY_DIFFICULTY[arcade.difficultyPreset],
  );
}

function findEntityLocation(document: GameDocument, entityId: string) {
  for (const scene of document.scenes) {
    const entityIndex = scene.entities.findIndex(
      (entity) => entity.id === entityId,
    );
    if (entityIndex !== -1) {
      return {
        scene,
        entity: scene.entities[entityIndex]!,
        entityIndex,
      };
    }
  }
  return undefined;
}

function sizeFitsScene(
  size: { width: number; height: number },
  scene: GameDocument["scenes"][number],
): boolean {
  return (
    size.width <= scene.world.size.width &&
    size.height <= scene.world.size.height
  );
}

function configuredHazardAssetUsage(
  document: GameDocument,
  hazards: ArcadeHazardConfiguration,
): {
  catalogEntryIds: Set<string>;
  visualAssetIds: Set<string>;
} {
  const hazardEntityIds = new Set(
    hazards.pool.map((member) => member.entityId),
  );
  const assetsById = new Map(document.assets.map((asset) => [asset.id, asset]));
  const catalogEntryIds = new Set<string>();
  const visualAssetIds = new Set<string>();
  for (const entity of document.scenes.flatMap((scene) => scene.entities)) {
    if (!hazardEntityIds.has(entity.id)) continue;
    const visual = entity.components.visual;
    const assetId = visual?.mode === "asset" ? visual.assetId : undefined;
    if (assetId) visualAssetIds.add(assetId);
    const asset = assetId ? assetsById.get(assetId) : undefined;
    if (
      asset?.source?.type === "shared-warehouse" &&
      asset.source.catalogAssetId
    ) {
      catalogEntryIds.add(asset.source.catalogAssetId);
    }
  }
  for (const entry of findSharedAssetCatalogEntries({
    role: "hazard",
    styleContract: "pixi-overhead-arcade-v1",
  })) {
    if (entry.assetIds.some((assetId) => visualAssetIds.has(assetId))) {
      catalogEntryIds.add(entry.id);
    }
  }
  return { catalogEntryIds, visualAssetIds };
}

function manifestCanAcceptCatalogAsset(
  document: GameDocument,
  entry: SharedAssetCatalogEntry,
): boolean {
  const existingAssetsById = new Map(
    document.assets.map((asset) => [asset.id, asset]),
  );
  let trustedAssets: GameAsset[];
  try {
    trustedAssets = copySharedCatalogAssetToManifest([], entry.id);
  } catch {
    return false;
  }
  return trustedAssets.every((trustedAsset) => {
    const existingAsset = existingAssetsById.get(trustedAsset.id);
    return (
      existingAsset === undefined ||
      manifestAssetsMatch(existingAsset, trustedAsset)
    );
  });
}

function manifestAssetsMatch(left: GameAsset, right: GameAsset): boolean {
  return (
    left.id === right.id &&
    left.kind === right.kind &&
    left.src === right.src &&
    JSON.stringify(left.animations) === JSON.stringify(right.animations) &&
    left.source?.type === right.source?.type &&
    left.source?.storageBucket === right.source?.storageBucket &&
    left.source?.role === right.source?.role &&
    left.source?.catalogAssetId === right.source?.catalogAssetId &&
    left.source?.packId === right.source?.packId &&
    left.source?.styleContract === right.source?.styleContract
  );
}

function applyCatalogAssetToHazardEntity(
  entity: GameEntity,
  entry: SharedAssetCatalogEntry,
  label: string,
  geometryScale: number,
): GameEntity {
  const collider = entity.components.collider;
  const size = {
    width: Math.max(8, Math.round(entry.defaultSize.width * geometryScale)),
    height: Math.max(8, Math.round(entry.defaultSize.height * geometryScale)),
  };
  return {
    ...entity,
    name: label,
    components: {
      ...entity.components,
      transform: entity.components.transform
        ? {
            ...entity.components.transform,
            size,
          }
        : undefined,
      visual: {
        mode: "asset",
        assetId: entry.assetIds[0]!,
        opacity: entity.components.visual?.opacity ?? 1,
      },
      collider: collider
        ? collider.shape === "rectangle"
          ? { ...collider, size }
          : {
              ...collider,
              radius: Math.min(size.width, size.height) / 2,
            }
        : undefined,
    },
  };
}

function hazardPoolCounts(
  hazards: ArcadeHazardConfiguration,
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const member of hazards.pool) {
    counts.set(member.hazardTypeId, (counts.get(member.hazardTypeId) ?? 0) + 1);
  }
  return counts;
}

function uniqueId(preferred: string, existing: ReadonlySet<string>): string {
  if (!existing.has(preferred)) return preferred;
  let suffix = 2;
  while (existing.has(`${preferred}-${suffix}`)) suffix += 1;
  return `${preferred}-${suffix}`;
}

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "hazard"
  );
}

function toTitleLabel(value: string): string {
  return value
    .trim()
    .split(/\s+/)
    .map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1)}`)
    .join(" ");
}
