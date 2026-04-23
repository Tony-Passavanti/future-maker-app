#!/usr/bin/env node
// PostToolUse hook: when a production source file is edited, remind the agent
// to confirm a failing test was written first and run the suite.
// Exits 0 always (advisory only — never blocks).
let data = "";
process.stdin.on("data", (c) => (data += c));
process.stdin.on("end", () => {
  try {
    const j = JSON.parse(data);
    const f = j?.tool_input?.file_path || "";
    const isProd = /[\\/](app|lib|components)[\\/].+\.(ts|tsx)$/.test(f);
    const isTest = /\.test\.(ts|tsx)$/.test(f);
    if (isProd && !isTest) {
      console.error(
        `[tdd] Edited ${f} — if this is production code, confirm a failing test was written first. Run: npm test`,
      );
    }
  } catch {
    // silent — never break the tool call
  }
});
