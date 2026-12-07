import { readFileSync } from "node:fs";
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// Legacy files that broke a guardrail below when it was turned on (2026-12-06).
// Remove a file from a list when you fix it; never add one.
const ratchet = JSON.parse(readFileSync(new URL("./eslint.ratchet.json", import.meta.url), "utf8"));

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // eslint-config-next already ignores .next, out, build and next-env.d.ts.
  globalIgnores(["dist/**", ".vinext/**", "src/vendor/**"]),
  {
    rules: {
      // `_name` marks a deliberately unused argument or a destructure-to-drop.
      "@typescript-eslint/no-unused-vars": ["warn", {
        argsIgnorePattern: "^_",
        varsIgnorePattern: "^_",
        caughtErrorsIgnorePattern: "^_"
      }],
      // React Compiler lints: tracked debt, refactored incrementally.
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/purity": "warn",
      "react-hooks/static-components": "warn",
      "react-hooks/preserve-manual-memoization": "warn",
    },
  },
  // Guardrails against agent-written code re-growing (SIMPLIFY.md). Never raise a
  // threshold to pass: refactor, or (for legacy code only) use the ratchet list.
  {
    files: ["**/*.{ts,tsx,mts}"],
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    rules: {
      complexity: ["error", 8],
      "max-depth": ["error", 3],
      "max-lines-per-function": ["error", { max: 50, skipBlankLines: true, skipComments: true }],
      "max-lines": ["error", { max: 300, skipBlankLines: true, skipComments: true }],
      "max-params": ["error", 3],
      "no-nested-ternary": "error",
      "no-else-return": "error",
      "prefer-const": "error",
      "no-param-reassign": "error",
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-non-null-assertion": "error",
      "@typescript-eslint/switch-exhaustiveness-check": "error",
      "@typescript-eslint/explicit-module-boundary-types": "error",
      "@typescript-eslint/no-unnecessary-condition": "error",
      "@typescript-eslint/strict-boolean-expressions": "error",
    },
  },
  // Tests may be longer, never looser on types.
  {
    files: ["**/*.test.{ts,tsx}", "e2e/**", "test/**"],
    rules: { "max-lines-per-function": "off", "max-lines": "off" },
  },
  ...Object.entries(ratchet).map(([rule, files]) => ({ files, rules: { [rule]: "off" } })),
]);

export default eslintConfig;
