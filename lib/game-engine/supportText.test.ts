import { describe, expect, it } from "vitest";

import {
  parseSupportTextLines,
  SUPPORT_TEXT_MAX_LINE_LENGTH,
} from "./supportText";

describe("support text safety", () => {
  it("normalizes one to three short support text lines", () => {
    const result = parseSupportTextLines([
      "  Look for the Silver Key.  ",
      "Bring it back to the Garden Gate.",
    ]);

    expect(result).toEqual({
      ok: true,
      lines: ["Look for the Silver Key.", "Bring it back to the Garden Gate."],
    });
  });

  it("rejects too many support text lines", () => {
    const result = parseSupportTextLines(["One.", "Two.", "Three.", "Four."]);

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected too many support text lines to fail.");
    }
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "too_many_items",
          path: "lines",
        }),
      ]),
    );
  });

  it("rejects oversized, linked, or unsafe support text", () => {
    const result = parseSupportTextLines([
      "a".repeat(SUPPORT_TEXT_MAX_LINE_LENGTH + 1),
      "Visit https://example.com for the answer.",
      "Find the weapon by the gate.",
    ]);

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected unsafe support text to fail.");
    }
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ code: "text_too_long", path: "lines[0]" }),
        expect.objectContaining({
          code: "unsafe_support_text",
          path: "lines[1]",
        }),
        expect.objectContaining({
          code: "unsafe_support_text",
          path: "lines[2]",
        }),
      ]),
    );
  });

  it("rejects domain-style links and contact text", () => {
    const result = parseSupportTextLines([
      "Visit www.example.com for the key.",
      "Ask example.com for the answer.",
      "Call 555-123-4567 for hints.",
    ]);

    expect(result.ok).toBe(false);
    if (result.ok) {
      throw new Error("Expected contact-like support text to fail.");
    }
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "unsafe_support_text",
          path: "lines[0]",
        }),
        expect.objectContaining({
          code: "unsafe_support_text",
          path: "lines[1]",
        }),
        expect.objectContaining({
          code: "unsafe_support_text",
          path: "lines[2]",
        }),
      ]),
    );
  });
});
