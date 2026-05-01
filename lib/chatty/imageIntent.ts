const IMAGE_REQUEST_PATTERNS = [
  /\bdraw\b/i,
  /\bimage\b/i,
  /\bpicture\b/i,
  /\bsprite\b/i,
  /\bcharacter art\b/i,
  /\bbackground art\b/i,
] as const;

export function isChattyImageRequest(prompt: string) {
  return IMAGE_REQUEST_PATTERNS.some((pattern) => pattern.test(prompt));
}
