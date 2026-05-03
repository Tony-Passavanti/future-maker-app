// Vitest config. Kept minimal; defaults are fine for Zone 1 (pure logic).
// We will extend this when Zone 2 (DB) tests land and need a setup file that
// boots the local Supabase client / resets state between tests.
import { resolve } from "node:path";

import { defineConfig } from "vitest/config";

export default defineConfig({
  // The `server-only` package throws from its default entry to prevent client
  // bundles from importing server code. Next.js avoids that by setting the
  // "react-server" export condition in Server Component builds. Vitest runs
  // under the plain "default" condition, so we alias `server-only` to its own
  // empty.js, the same file the react-server condition would resolve to.
  resolve: {
    alias: {
      "@": resolve(__dirname),
      "server-only": resolve(__dirname, "node_modules/server-only/empty.js"),
    },
  },
  test: {
    // Match colocated `*.test.ts` / `*.test.tsx` files anywhere in the repo
    // except node_modules / build output. Colocation is the convention per
    // docs/development/workflow.md.
    include: ["**/*.test.ts", "**/*.test.tsx"],
    exclude: [
      "node_modules/**",
      ".next/**",
      "out/**",
      "build/**",
      ".claude/**",
    ],

    // Node env by default. Zone 3 component tests (when they land) will
    // override this file-by-file with `// @vitest-environment jsdom`.
    environment: "node",

    // Loads .env.local into process.env before any test file runs. Zone 2
    // integration tests need NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY
    // to reach the local stack.
    setupFiles: ["./lib/test/env.ts"],
  },
});
