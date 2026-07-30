import type {
  ArcadeHazardMovementVariety,
  HazardEntryEdge,
  HazardMotionProfile,
} from "./types";

export const supportedHazardMotionProfilesForEdge = (
  edge: HazardEntryEdge,
): HazardMotionProfile[] =>
  edge === "top"
    ? ["straight", "diagonal", "weave"]
    : ["straight", "diagonal", "horizontal-sweep"];

export const effectiveArcadeHazardMotionProfiles = (
  configuredProfiles: HazardMotionProfile[],
  movementVariety?: ArcadeHazardMovementVariety,
  typeOverride?: HazardMotionProfile[],
): HazardMotionProfile[] => {
  if (typeOverride) {
    return [...typeOverride];
  }
  if (movementVariety === "straight-only") {
    return ["straight"];
  }
  if (movementVariety === "mixed") {
    const second = configuredProfiles.find((profile) => profile !== "straight");
    return second ? ["straight", second] : ["straight"];
  }
  return [...configuredProfiles];
};

export const effectiveArcadeHazardMotionProfilesForSpawner = (
  configuredProfiles: HazardMotionProfile[],
  movementVariety: ArcadeHazardMovementVariety | undefined,
  typeOverride: HazardMotionProfile[] | undefined,
  spawnerProfiles: HazardMotionProfile[],
  spawnerEntries: HazardEntryEdge[],
): HazardMotionProfile[] => {
  const effectiveProfiles =
    movementVariety === undefined && typeOverride === undefined
      ? spawnerProfiles
      : effectiveArcadeHazardMotionProfiles(
          configuredProfiles,
          movementVariety,
          typeOverride,
        );
  return effectiveProfiles.filter(
    (profile) =>
      spawnerProfiles.includes(profile) &&
      spawnerEntries.some((edge) =>
        supportedHazardMotionProfilesForEdge(edge).includes(profile),
      ),
  );
};
