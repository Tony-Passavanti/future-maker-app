import { afterEach, describe, expect, it, vi } from "vitest";

const originalPlaywrightPort = process.env.PLAYWRIGHT_PORT;

async function loadPlaywrightConfig(port?: string) {
  vi.resetModules();

  if (port === undefined) {
    delete process.env.PLAYWRIGHT_PORT;
  } else {
    process.env.PLAYWRIGHT_PORT = port;
  }

  return (await import("./playwright.config")).default;
}

afterEach(() => {
  vi.resetModules();

  if (originalPlaywrightPort === undefined) {
    delete process.env.PLAYWRIGHT_PORT;
  } else {
    process.env.PLAYWRIGHT_PORT = originalPlaywrightPort;
  }
});

describe("Playwright port configuration", () => {
  it(
    "uses one validated PLAYWRIGHT_PORT for the server command and URLs",
    async () => {
      const config = await loadPlaywrightConfig("3013");
      const webServer = Array.isArray(config.webServer)
        ? config.webServer[0]
        : config.webServer;

      expect(config.use?.baseURL).toBe("http://localhost:3013");
      expect(webServer?.url).toBe("http://localhost:3013");
      expect(webServer?.command).toBe("npm run dev -- --port 3013");
    },
    10_000,
  );

  it("defaults PLAYWRIGHT_PORT to 3000", async () => {
    const config = await loadPlaywrightConfig();
    const webServer = Array.isArray(config.webServer)
      ? config.webServer[0]
      : config.webServer;

    expect(config.use?.baseURL).toBe("http://localhost:3000");
    expect(webServer?.url).toBe("http://localhost:3000");
    expect(webServer?.command).toBe("npm run dev -- --port 3000");
  });

  it.each(["3013.5", "not-a-port", "1023", "65536"])(
    "rejects invalid PLAYWRIGHT_PORT %s",
    async (port) => {
      await expect(loadPlaywrightConfig(port)).rejects.toThrow(
        `Invalid PLAYWRIGHT_PORT: ${port}`,
      );
    },
  );
});
