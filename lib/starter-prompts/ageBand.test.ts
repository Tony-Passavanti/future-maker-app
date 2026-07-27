import { describe, expect, it } from "vitest";

import { validatedStarterAgeBandFromChild } from "./ageBand";

describe("validatedStarterAgeBandFromChild", () => {
  it.each([4, 18])("fails closed for unsupported age %s", (age) => {
    expect(
      validatedStarterAgeBandFromChild(
        { age_bracket: "7-9", birth_year: 2026 - age },
        2026,
      ),
    ).toBeNull();
  });

  it("uses the required persisted bracket for a legacy profile without birth year", () => {
    expect(
      validatedStarterAgeBandFromChild(
        { age_bracket: "10-12", birth_year: null },
        2026,
      ),
    ).toBe("11-13");
  });
});
