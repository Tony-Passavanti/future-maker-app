import { defineConfig, devices } from "@playwright/test";

const playwrightPortValue = process.env.PLAYWRIGHT_PORT ?? "3000";

// Fail before Playwright starts a server so a typo cannot silently target a
// different app or a privileged system port.
if (!/^\d+$/.test(playwrightPortValue)) {
  throw new Error(`Invalid PLAYWRIGHT_PORT: ${playwrightPortValue}`);
}

const playwrightPort = Number(playwrightPortValue);

if (playwrightPort < 1024 || playwrightPort > 65_535) {
  throw new Error(`Invalid PLAYWRIGHT_PORT: ${playwrightPortValue}`);
}

const playwrightOrigin = `http://localhost:${playwrightPort}`;

export default defineConfig({
  // E2E specs live in tests/e2e and use the .spec.ts extension so they never
  // collide with Vitest's *.test.ts discovery.
  testDir: "./tests/e2e",
  timeout: 30_000,
  fullyParallel: false, // Tests share the local Supabase stack.
  // fullyParallel governs within-file parallelism; separate files still get
  // their own workers by default. Supabase local auth rate-limits sign-ups
  // under a handful of concurrent sessions, so pin the whole suite to one
  // worker for determinism.
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: playwrightOrigin,
    trace: "retain-on-failure",
  },
  // Auto-boot `next dev` for the test run. Do not reuse an existing server:
  // E2E coverage depends on fake Chatty/image env vars and must not hit live AI.
  webServer: {
    command: `npm run dev -- --port ${playwrightPort}`,
    env: {
      FMS_ADMIN_EMAILS: process.env.FMS_ADMIN_EMAILS
        ? `${process.env.FMS_ADMIN_EMAILS},admin-e2e@fms.local`
        : "admin-e2e@fms.local",
      FMS_FAKE_CHATTY: "1",
      FMS_FAKE_CHATTY_SURFACE_INVALID_EDITS: "1",
      FMS_FAKE_IMAGE_GENERATION: "1",
      FMS_FAKE_STARTER_PLANNER: "1",
      FMS_FAKE_SEMANTIC_INTERPRETER: "snowy-anchor",
      FMS_FAKE_SEMANTIC_COMPLETENESS: "complete",
      FMS_FAKE_SEMANTIC_ASSET_EMBEDDINGS: "snowy-anchor",
    },
    url: playwrightOrigin,
    reuseExistingServer: false,
    timeout: 120_000,
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
