import type { StarterPromptAgeBand } from "./types";

export type StarterChildProfile = {
  age_bracket: "7-9" | "10-12" | "13+";
  birth_year: number | null;
};

export function starterAgeBandFromChild(
  child: StarterChildProfile,
  referenceYear = new Date().getFullYear(),
): StarterPromptAgeBand {
  if (typeof child.birth_year === "number") {
    const age = referenceYear - child.birth_year;
    if (age <= 7) return "5-7";
    if (age <= 10) return "8-10";
    if (age <= 13) return "11-13";
    return "14-17";
  }

  if (child.age_bracket === "7-9") return "8-10";
  if (child.age_bracket === "10-12") return "11-13";
  return "14-17";
}

export function validatedStarterAgeBandFromChild(
  child: StarterChildProfile,
  referenceYear = new Date().getFullYear(),
): StarterPromptAgeBand | null {
  const derivedAge =
    typeof child.birth_year === "number"
      ? referenceYear - child.birth_year
      : null;
  if (
    child.birth_year !== null &&
    (!Number.isInteger(child.birth_year) ||
      derivedAge === null ||
      derivedAge < 5 ||
      derivedAge > 17)
  ) {
    return null;
  }
  return starterAgeBandFromChild(child, referenceYear);
}
