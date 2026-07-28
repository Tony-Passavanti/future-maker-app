const normalizeHazardLabel = (value: string): string =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

export const canonicalizeHazardLabelToken = (token: string): string => {
  let singular = token;
  if (token.length > 3 && token.endsWith("ies")) {
    singular = token.slice(0, -3);
  } else if (
    token.length > 3 &&
    token.endsWith("s") &&
    !token.endsWith("ss") &&
    !token.endsWith("us") &&
    !token.endsWith("is")
  ) {
    singular = token.slice(0, -1);
  }
  if (singular.length > 2 && singular.endsWith("ie")) {
    return singular.slice(0, -2);
  }
  return singular.length > 3 && singular.endsWith("y")
    ? singular.slice(0, -1)
    : singular;
};

export const canonicalHazardLabelTokens = (value: string): string[] =>
  normalizeHazardLabel(value)
    .split(" ")
    .filter(Boolean)
    .map(canonicalizeHazardLabelToken);

export const hazardLabelIdentity = (value: string): string =>
  canonicalHazardLabelTokens(value).join(" ");
