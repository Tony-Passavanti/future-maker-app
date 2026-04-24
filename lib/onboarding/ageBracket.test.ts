import { describe, expect, it } from "vitest";

import { ageBracketFromBirthYear } from "./ageBracket";

describe("ageBracketFromBirthYear", () => {
  // Reference year chosen so boundaries are exact. Platform target age
  // window is 8-13, so brackets are '7-9' | '10-12' | '13+'.
  const now = 2026;

  it("maps ages 7-9 to '7-9'", () => {
    expect(ageBracketFromBirthYear(2019, now)).toBe("7-9"); // age 7
    expect(ageBracketFromBirthYear(2017, now)).toBe("7-9"); // age 9
  });

  it("maps ages 10-12 to '10-12'", () => {
    expect(ageBracketFromBirthYear(2016, now)).toBe("10-12"); // age 10
    expect(ageBracketFromBirthYear(2014, now)).toBe("10-12"); // age 12
  });

  it("maps age 13+ to '13+'", () => {
    expect(ageBracketFromBirthYear(2013, now)).toBe("13+"); // age 13
    expect(ageBracketFromBirthYear(2010, now)).toBe("13+"); // age 16
  });

  it("treats under-7 as '7-9' (youngest supported bracket)", () => {
    expect(ageBracketFromBirthYear(2022, now)).toBe("7-9");
  });
});
