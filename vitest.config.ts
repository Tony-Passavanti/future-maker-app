// Vitest config. Kept minimal — defaults are fine for Zone 1 (pure logic).
// We will extend this when Zone 2 (DB) tests land and need a setup file that
// boots the local Supabase client / resets state between tests.
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Match colocated `*.test.ts` / `*.test.tsx` files anywhere in the repo
    // except node_modules / build output. Colocation is the convention per
    // docs/development/workflow.md.
    include: ["**/*.test.ts", "**/*.test.tsx"],
    exclude: ["node_modules/**", ".next/**", "out/**", "build/**"],

    // Node env by default. Zone 3 component tests (when they land) will
    // override this file-by-file with `// @vitest-environment jsdom`.
    environment: "node",
  },
});
