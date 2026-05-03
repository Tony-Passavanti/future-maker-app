// ESLint flat config (ESLint 9+). Controls lint rules for all TS/TSX.
// Run via `npm run lint`. Editors with ESLint integration run this on save.

import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import importPlugin from "eslint-plugin-import";

const eslintConfig = defineConfig([
  // Next.js recommended configs.
  //   core-web-vitals: perf + a11y rules tuned for Next's app router.
  //   typescript: TS-aware lint rules.
  // Spread order matters — Next first, our overrides after so ours win.
  ...nextVitals,
  ...nextTs,
  {
    plugins: { import: importPlugin },
    settings: {
      // Lets import/order resolve `@/*` paths via tsconfig `paths`.
      // Without this, internal imports get classified as "unknown" and
      // the group ordering rule can't sort them correctly.
      "import/resolver": {
        typescript: {
          project: "./tsconfig.json",
        },
      },
    },
    rules: {
      // Enforces the import order locked in docs/development/workflow.md:
      // node builtins → external packages → internal (@/*) → relative.
      // --fix auto-reorders on save.
      "import/order": [
        "error",
        {
          groups: [
            "builtin", // node: fs, path, ...
            "external", // node_modules: react, next, ...
            "internal", // @/* (see pathGroups below)
            ["parent", "sibling", "index"], // ./, ../
          ],
          // Force `@/*` into the "internal" group. Without this pathGroup,
          // resolver treats them as "unknown" and they land at the bottom.
          pathGroups: [
            {
              pattern: "@/**",
              group: "internal",
              position: "before",
            },
          ],
          pathGroupsExcludedImportTypes: ["builtin"],
          "newlines-between": "always", // blank line between groups
          alphabetize: { order: "asc", caseInsensitive: true },
        },
      ],
      // Merges duplicate imports from the same module into one statement.
      "import/no-duplicates": "error",
      // Blank line after the last import — visual separation from code.
      "import/newline-after-import": "error",
    },
  },
  // Re-declaring ignores because eslint-config-next's defaults don't
  // propagate through defineConfig() in all versions. Keep in sync with
  // any build-output dirs we add later.
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    // Local agent worktrees can contain generated Next build output.
    ".claude/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
