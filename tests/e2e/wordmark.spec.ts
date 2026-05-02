import { expect, test } from "@playwright/test";

const PHRASE = "I am a Future Maker";

for (const path of ["/login", "/signup"]) {
  test.describe(`FutureMakerWordmark on ${path}`, () => {
    test("renders with accessible label and per-letter animated spans", async ({
      page,
    }) => {
      await page.goto(path);

      const wordmark = page.getByTestId("future-maker-wordmark");
      await expect(wordmark).toBeVisible();
      await expect(wordmark).toHaveAccessibleName(PHRASE);

      // Each non-space character should be its own decorative span.
      const letters = wordmark.locator("[data-wordmark-letter]");
      const expectedLetterCount = PHRASE.replace(/\s/g, "").length;
      await expect(letters).toHaveCount(expectedLetterCount);

      // Letters are decorative — the accessible name comes from the sr-only
      // copy of the phrase, not the per-letter spans.
      const firstLetter = letters.first();
      await expect(firstLetter).toHaveAttribute("aria-hidden", "true");

      // Animation must be running by default (no reduced-motion preference).
      const animationName = await firstLetter.evaluate(
        (el) => window.getComputedStyle(el).animationName,
      );
      expect(animationName).toBe("future-maker-wordmark-cycle");
    });

    test("respects prefers-reduced-motion: reduce", async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(path);

      const firstLetter = page
        .getByTestId("future-maker-wordmark")
        .locator("[data-wordmark-letter]")
        .first();

      const animationName = await firstLetter.evaluate(
        (el) => window.getComputedStyle(el).animationName,
      );
      expect(animationName).toBe("none");
    });
  });
}
