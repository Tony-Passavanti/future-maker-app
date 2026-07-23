import type { GameAssetAnimation, Size2, Vector2 } from "./types";

export const sharedAssetCatalogRoles = [
  "player-character",
  "arcade-player-object",
  "npc",
  "prop",
  "container",
  "item",
  "collectible",
  "hazard",
  "terrain-tile",
  "tileset",
  "background",
  "projectile",
  "effect",
  "ui-icon",
  "ui-panel",
] as const;

export type SharedAssetCatalogRole = (typeof sharedAssetCatalogRoles)[number];

export const sharedAssetStyleContracts = [
  "pixi-top-down-adventure-v1",
  "pixi-overhead-arcade-v1",
] as const;

export type SharedAssetStyleContract =
  (typeof sharedAssetStyleContracts)[number];

export type SharedAssetArcadeProfile =
  | "arcade-static"
  | "arcade-thrust"
  | "arcade-shooter"
  | "arcade-catcher";

export type SharedAssetAnimationContract =
  | {
      kind: "adventure-character";
      states: string[];
      directions: string[];
      framesPerAnimation: Record<string, number>;
    }
  | {
      kind: "arcade-profile";
      profile: SharedAssetArcadeProfile;
      states: string[];
      directions: string[];
      framesPerAnimation: Record<string, number>;
    };

export type SharedAssetCatalogEntry = {
  id: string;
  assetIds: string[];
  packId: string;
  roles: SharedAssetCatalogRole[];
  tags: string[];
  aliases: string[];
  styleContract: SharedAssetStyleContract;
  defaultSize: Size2;
  defaultAnchor: Vector2;
  animationContract?: SharedAssetAnimationContract;
  setMembers?: Record<string, string | string[]>;
  batchId?: string;
  licenseType?: string;
  usageEligibility?: SharedAssetUsageEligibility;
};

export type SharedAssetUsageEligibility = "internal-prototype";

export type SharedAssetCatalogQuery = {
  role?: SharedAssetCatalogRole;
  styleContract?: SharedAssetStyleContract;
  tags?: string[];
  aliases?: string[];
};

export type FactoryAssetCatalogStatus =
  | "planned"
  | "in-production"
  | "needs-retry"
  | "accepted"
  | "rejected"
  | "blocked";

export type FactoryAssetCatalogEntry = {
  assetId: string;
  assetIds: string[];
  assetSources: Record<string, string>;
  packId: string;
  role: SharedAssetCatalogRole;
  styleContract: SharedAssetStyleContract;
  src: string;
  animations: GameAssetAnimation[];
  defaultSize: Size2;
  defaultAnchor: Vector2;
  tags: string[];
  aliases: string[];
  animationContract?: SharedAssetAnimationContract;
  setMembers?: Record<string, string | string[]>;
  status: FactoryAssetCatalogStatus;
  batchId: string;
  licenseType: string;
  usageEligibility: SharedAssetUsageEligibility;
};

export type AssetCatalogValidationIssue = {
  path: string;
  code: string;
  message: string;
};

const kebabCasePattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const sharedAssetCatalogRoleSet = new Set<string>(sharedAssetCatalogRoles);
const sharedAssetStyleContractSet = new Set<string>(sharedAssetStyleContracts);

export const validateSharedAssetCatalogEntries = (
  entries: readonly SharedAssetCatalogEntry[],
): AssetCatalogValidationIssue[] => [
  ...validateUniqueEntryIds(entries),
  ...entries.flatMap((entry, index) =>
    validateSharedAssetCatalogEntry(entry, index),
  ),
];

export const adaptFactoryAssetCatalogEntry = (
  entry: FactoryAssetCatalogEntry,
): SharedAssetCatalogEntry => {
  if (entry.status !== "accepted") {
    throw new Error(
      `Cannot adapt non-accepted factory asset: ${entry.assetId}`,
    );
  }

  return {
    id: entry.assetId,
    assetIds: [...entry.assetIds],
    packId: entry.packId,
    roles: [entry.role],
    tags: [...entry.tags],
    aliases: [...entry.aliases],
    styleContract: entry.styleContract,
    defaultSize: { ...entry.defaultSize },
    defaultAnchor: { ...entry.defaultAnchor },
    batchId: entry.batchId,
    licenseType: entry.licenseType,
    usageEligibility: entry.usageEligibility,
    ...(entry.animationContract
      ? {
          animationContract: cloneSharedAnimationContract(
            entry.animationContract,
          ),
        }
      : {}),
    ...(entry.setMembers
      ? {
          setMembers: Object.fromEntries(
            Object.entries(entry.setMembers).map(([key, value]) => [
              key,
              Array.isArray(value) ? [...value] : value,
            ]),
          ),
        }
      : {}),
  };
};

const cloneSharedAnimationContract = (
  animationContract: SharedAssetAnimationContract,
): SharedAssetAnimationContract => {
  const base = {
    states: [...animationContract.states],
    directions: [...animationContract.directions],
    framesPerAnimation: { ...animationContract.framesPerAnimation },
  };

  if (animationContract.kind === "arcade-profile") {
    return {
      ...base,
      kind: "arcade-profile",
      profile: animationContract.profile,
    };
  }

  return {
    ...base,
    kind: "adventure-character",
  };
};

const validateUniqueEntryIds = (
  entries: readonly SharedAssetCatalogEntry[],
): AssetCatalogValidationIssue[] => {
  const issues: AssetCatalogValidationIssue[] = [];
  const seenEntryIds = new Set<string>();

  entries.forEach((entry, index) => {
    if (seenEntryIds.has(entry.id)) {
      issues.push({
        path: `[${index}].id`,
        code: "duplicate_entry_id",
        message: "Expected catalog entry ids to be unique.",
      });
    }

    seenEntryIds.add(entry.id);
  });

  return issues;
};

const validateSharedAssetCatalogEntry = (
  entry: SharedAssetCatalogEntry,
  index: number,
): AssetCatalogValidationIssue[] => {
  const issues: AssetCatalogValidationIssue[] = [];
  const entryPath = `[${index}]`;

  validateKebabId(entry.id, `${entryPath}.id`, "invalid_id", issues);
  validateKebabId(
    entry.packId,
    `${entryPath}.packId`,
    "invalid_pack_id",
    issues,
  );
  validateAssetIds(entry.assetIds, `${entryPath}.assetIds`, issues);
  validateRoles(entry.roles, `${entryPath}.roles`, issues);
  validateStyleContract(
    entry.styleContract,
    `${entryPath}.styleContract`,
    issues,
  );
  validateTerms(entry.tags, `${entryPath}.tags`, "missing_tags", issues);
  validateTerms(
    entry.aliases,
    `${entryPath}.aliases`,
    "missing_aliases",
    issues,
  );
  validateSize(entry.defaultSize, `${entryPath}.defaultSize`, issues);
  validateAnchor(entry.defaultAnchor, `${entryPath}.defaultAnchor`, issues);

  if (entry.animationContract) {
    validateAnimationContract(
      entry.animationContract,
      `${entryPath}.animationContract`,
      issues,
    );
  }

  if (entry.setMembers) {
    validateSetMembers(
      entry.setMembers,
      new Set(entry.assetIds),
      `${entryPath}.setMembers`,
      issues,
    );
  }

  return issues;
};

const validateKebabId = (
  value: string,
  path: string,
  code: string,
  issues: AssetCatalogValidationIssue[],
): void => {
  if (!kebabCasePattern.test(value)) {
    issues.push({
      path,
      code,
      message: "Expected a lowercase kebab-case id.",
    });
  }
};

const validateAssetIds = (
  assetIds: readonly string[],
  path: string,
  issues: AssetCatalogValidationIssue[],
): void => {
  if (assetIds.length === 0) {
    issues.push({
      path,
      code: "missing_asset_ids",
      message: "Expected at least one referenced asset id.",
    });
    return;
  }

  const seenAssetIds = new Set<string>();

  assetIds.forEach((assetId, index) => {
    validateKebabId(assetId, `${path}[${index}]`, "invalid_asset_id", issues);

    if (seenAssetIds.has(assetId)) {
      issues.push({
        path: `${path}[${index}]`,
        code: "duplicate_asset_id",
        message: "Expected asset ids to be unique inside one catalog entry.",
      });
    }

    seenAssetIds.add(assetId);
  });
};

const validateRoles = (
  roles: readonly SharedAssetCatalogRole[],
  path: string,
  issues: AssetCatalogValidationIssue[],
): void => {
  if (roles.length === 0) {
    issues.push({
      path,
      code: "missing_roles",
      message: "Expected at least one catalog role.",
    });
    return;
  }

  roles.forEach((role, index) => {
    if (!sharedAssetCatalogRoleSet.has(role)) {
      issues.push({
        path: `${path}[${index}]`,
        code: "invalid_role",
        message: "Expected a supported asset factory role.",
      });
    }
  });
};

const validateStyleContract = (
  styleContract: SharedAssetStyleContract,
  path: string,
  issues: AssetCatalogValidationIssue[],
): void => {
  if (!sharedAssetStyleContractSet.has(styleContract)) {
    issues.push({
      path,
      code: "invalid_style_contract",
      message: "Expected a supported asset factory style contract.",
    });
  }
};

const validateTerms = (
  terms: readonly string[],
  path: string,
  missingCode: string,
  issues: AssetCatalogValidationIssue[],
): void => {
  if (terms.length === 0) {
    issues.push({
      path,
      code: missingCode,
      message: "Expected at least one search term.",
    });
    return;
  }

  terms.forEach((term, index) => {
    if (term.trim() === "" || term !== term.trim().toLowerCase()) {
      issues.push({
        path: `${path}[${index}]`,
        code: "invalid_term",
        message: "Expected a non-empty lowercase normalized search term.",
      });
    }
  });
};

const validateSize = (
  size: Size2,
  path: string,
  issues: AssetCatalogValidationIssue[],
): void => {
  if (!Number.isFinite(size.width) || size.width <= 0) {
    issues.push({
      path: `${path}.width`,
      code: "invalid_size",
      message: "Expected width to be greater than zero.",
    });
  }

  if (!Number.isFinite(size.height) || size.height <= 0) {
    issues.push({
      path: `${path}.height`,
      code: "invalid_size",
      message: "Expected height to be greater than zero.",
    });
  }
};

const validateAnchor = (
  anchor: Vector2,
  path: string,
  issues: AssetCatalogValidationIssue[],
): void => {
  if (!Number.isFinite(anchor.x) || anchor.x < 0 || anchor.x > 1) {
    issues.push({
      path: `${path}.x`,
      code: "invalid_anchor",
      message: "Expected x to be a normalized value from 0 to 1.",
    });
  }

  if (!Number.isFinite(anchor.y) || anchor.y < 0 || anchor.y > 1) {
    issues.push({
      path: `${path}.y`,
      code: "invalid_anchor",
      message: "Expected y to be a normalized value from 0 to 1.",
    });
  }
};

const validateAnimationContract = (
  animationContract: SharedAssetAnimationContract,
  path: string,
  issues: AssetCatalogValidationIssue[],
): void => {
  if (
    animationContract.kind !== "adventure-character" &&
    animationContract.kind !== "arcade-profile"
  ) {
    issues.push({
      path: `${path}.kind`,
      code: "invalid_animation_contract_kind",
      message: "Expected a supported animation contract kind.",
    });
  }

  validateTerms(
    animationContract.states,
    `${path}.states`,
    "missing_animation_states",
    issues,
  );
  validateTerms(
    animationContract.directions,
    `${path}.directions`,
    "missing_animation_directions",
    issues,
  );
  if (animationContract.kind === "arcade-profile") {
    validateArcadeProfile(animationContract.profile, `${path}.profile`, issues);
  }

  validateFramesPerAnimation(
    animationContract.framesPerAnimation,
    animationContract.states,
    `${path}.framesPerAnimation`,
    issues,
  );
};

const validateArcadeProfile = (
  profile: SharedAssetArcadeProfile,
  path: string,
  issues: AssetCatalogValidationIssue[],
): void => {
  if (
    profile !== "arcade-static" &&
    profile !== "arcade-thrust" &&
    profile !== "arcade-shooter" &&
    profile !== "arcade-catcher"
  ) {
    issues.push({
      path,
      code: "invalid_arcade_profile",
      message: "Expected a supported arcade animation profile.",
    });
  }
};

const validateFramesPerAnimation = (
  framesPerAnimation: Record<string, number>,
  states: readonly string[],
  path: string,
  issues: AssetCatalogValidationIssue[],
): void => {
  const entries = Object.entries(framesPerAnimation);
  const stateSet = new Set(states);

  if (entries.length === 0) {
    issues.push({
      path,
      code: "missing_frames_per_animation",
      message: "Expected frame counts for at least one animation state.",
    });
    return;
  }

  for (const [state, frameCount] of entries) {
    if (state.trim() === "" || state !== state.trim().toLowerCase()) {
      issues.push({
        path: `${path}.${state}`,
        code: "invalid_animation_state",
        message: "Expected animation frame keys to match normalized states.",
      });
    }

    if (!Number.isInteger(frameCount) || frameCount <= 0) {
      issues.push({
        path: `${path}.${state}`,
        code: "invalid_frame_count",
        message: "Expected frame counts to be positive integers.",
      });
    }

    if (!stateSet.has(state)) {
      issues.push({
        path: `${path}.${state}`,
        code: "unknown_state_frame_count",
        message: "Expected every frame-count key to be listed in states.",
      });
    }
  }

  for (const state of states) {
    if (!Object.prototype.hasOwnProperty.call(framesPerAnimation, state)) {
      issues.push({
        path: `${path}.${state}`,
        code: "missing_state_frame_count",
        message: "Expected every animation state to define a frame count.",
      });
    }
  }
};

const validateSetMembers = (
  setMembers: Record<string, string | string[]>,
  assetIds: ReadonlySet<string>,
  path: string,
  issues: AssetCatalogValidationIssue[],
): void => {
  for (const [key, value] of Object.entries(setMembers)) {
    if (key.trim() === "") {
      issues.push({
        path,
        code: "invalid_set_member_key",
        message: "Expected set member keys to be non-empty.",
      });
    }

    const values = Array.isArray(value) ? value : [value];

    values.forEach((assetId, index) => {
      if (!assetIds.has(assetId)) {
        issues.push({
          path: `${path}.${key}[${index}]`,
          code: "unknown_set_member_asset_id",
          message:
            "Expected every set member asset id to be listed in assetIds.",
        });
      }
    });
  }
};
