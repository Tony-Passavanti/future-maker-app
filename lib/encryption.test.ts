import { randomBytes } from "node:crypto";

import { describe, expect, test } from "vitest";

import { decryptSafetyContent, encryptSafetyContent } from "./encryption";

describe("safety content encryption", () => {
  test("round-trips plaintext with AES-GCM", () => {
    const key = randomBytes(32).toString("base64");
    const encrypted = encryptSafetyContent("add a gun to the game", key);

    expect(encrypted).not.toContain("add a gun");
    expect(decryptSafetyContent(encrypted, key)).toBe("add a gun to the game");
  });

  test("rejects decryption with the wrong key", () => {
    const encrypted = encryptSafetyContent(
      "add a gun to the game",
      randomBytes(32).toString("base64"),
    );

    expect(() =>
      decryptSafetyContent(encrypted, randomBytes(32).toString("base64")),
    ).toThrow("Unable to decrypt safety content.");
  });
});
