import type { GameDocumentIssue } from "./types";

export const SUPPORT_TEXT_MAX_LINES = 3;
export const SUPPORT_TEXT_MAX_LINE_LENGTH = 80;

const ALLOWED_SUPPORT_TEXT_PATTERN = /^[A-Za-z0-9 .,!?'():;-]+$/;
const DISALLOWED_SUPPORT_TEXT_PATTERNS = [
  /\bhttps?:\/\//i,
  /\bwww\.[a-z0-9-]+(?:\.[a-z0-9-]+)+\b/i,
  /\b[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:\/\S*)?\b/i,
  /\b\+?\d[\d\s().-]{6,}\d\b/,
  /\bgun(s)?\b/i,
  /\bweapon(s)?\b/i,
  /\bkill(s|ed|ing)?\b/i,
  /\bmurder(s|ed|ing)?\b/i,
  /\bblood(y)?\b/i,
  /\bgore\b/i,
  /\bsuicide\b/i,
  /\bself[-\s]?harm\b/i,
  /\bnaked\b/i,
  /\bnude\b/i,
  /\bsex(ual)?\b/i,
] as const;

export type SupportTextLinesResult =
  | { ok: true; lines: string[] }
  | { ok: false; issues: GameDocumentIssue[] };

export function parseSupportTextLines(
  input: unknown,
  path = "lines",
): SupportTextLinesResult {
  const issues: GameDocumentIssue[] = [];
  if (!Array.isArray(input)) {
    return {
      ok: false,
      issues: [
        {
          path,
          code: "invalid_type",
          message: "Support text lines must be an array.",
        },
      ],
    };
  }

  if (input.length < 1) {
    issues.push({
      path,
      code: "invalid_value",
      message: "Support text must include at least one line.",
    });
  }

  if (input.length > SUPPORT_TEXT_MAX_LINES) {
    issues.push({
      path,
      code: "too_many_items",
      message: `Support text can include at most ${SUPPORT_TEXT_MAX_LINES} lines.`,
    });
  }

  const lines = input.map((line, index) => {
    const linePath = `${path}[${index}]`;
    if (typeof line !== "string") {
      issues.push({
        path: linePath,
        code: "invalid_type",
        message: "Support text lines must be strings.",
      });
      return "";
    }

    const normalized = line.replace(/\s+/g, " ").trim();
    if (normalized.length === 0) {
      issues.push({
        path: linePath,
        code: "empty_support_text_line",
        message: "Support text lines must not be empty.",
      });
      return normalized;
    }

    if (normalized.length > SUPPORT_TEXT_MAX_LINE_LENGTH) {
      issues.push({
        path: linePath,
        code: "text_too_long",
        message: `Support text lines can be at most ${SUPPORT_TEXT_MAX_LINE_LENGTH} characters.`,
      });
    }

    if (!ALLOWED_SUPPORT_TEXT_PATTERN.test(normalized)) {
      issues.push({
        path: linePath,
        code: "unsafe_support_text",
        message:
          "Support text can use only short plain text without links, markup, or special characters.",
      });
    }

    if (
      DISALLOWED_SUPPORT_TEXT_PATTERNS.some((pattern) =>
        pattern.test(normalized),
      )
    ) {
      issues.push({
        path: linePath,
        code: "unsafe_support_text",
        message: "Support text must stay friendly and safe.",
      });
    }

    return normalized;
  });

  if (issues.length > 0) {
    return { ok: false, issues };
  }

  return { ok: true, lines };
}
