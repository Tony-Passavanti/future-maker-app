import { describe, expect, it } from "vitest";

describe("vitest wiring", () => {
  it("runs a passing test", () => {
    expect(1 + 1).toBe(2);
  });
});
