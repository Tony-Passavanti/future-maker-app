export const CHATTY_SAFETY_REFUSAL =
  "I can't help add unsafe content, but I can help with colors, names, speed, jumps, level names, coins, platforms, doors, and levels.";

const DISALLOWED_PATTERNS = [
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

export type PromptSafetyDecision =
  | { allowed: true }
  | {
      allowed: false;
      guardrailType: "input_filter";
      layer: "chatty_prompt";
      severity: "block";
      systemResponse: string;
    };

export function filterChattyPrompt(prompt: string): PromptSafetyDecision {
  const isDisallowed = DISALLOWED_PATTERNS.some((pattern) =>
    pattern.test(prompt),
  );

  if (!isDisallowed) {
    return { allowed: true };
  }

  return {
    allowed: false,
    guardrailType: "input_filter",
    layer: "chatty_prompt",
    severity: "block",
    systemResponse: CHATTY_SAFETY_REFUSAL,
  };
}
