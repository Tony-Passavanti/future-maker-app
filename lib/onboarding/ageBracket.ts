import type { AgeBracket } from "./createChild";

export function ageBracketFromBirthYear(
  birthYear: number,
  referenceYear: number = new Date().getFullYear(),
): AgeBracket {
  const age = referenceYear - birthYear;
  if (age >= 13) return "13+";
  if (age >= 10) return "10-12";
  return "7-9";
}
