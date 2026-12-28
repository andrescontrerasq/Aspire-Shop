import js from "@eslint/js";
import nextVitals from "eslint-config-next/core-web-vitals";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

export default defineConfig([
  globalIgnores([
    ".claude/worktrees/",
    "**/node_modules/",
    "**/.next/",
    "**/coverage/",
    "**/playwright-report/",
    "**/test-results/",
    "**/next-env.d.ts",
    "src/db/migraciones/",
  ]),
  js.configs.recommended,
  { extends: [nextVitals] },
  {
    // Va después de Next para que el parser de typescript-eslint (con tipos) quede activo.
    files: ["**/*.{ts,tsx}"],
    extends: [tseslint.configs.recommendedTypeChecked],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      "@typescript-eslint/consistent-type-imports": "error",
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", ignoreRestSiblings: true },
      ],
      "@typescript-eslint/switch-exhaustiveness-check": "error",
      // Regla de oro 5: dinero nunca en float.
      "no-restricted-globals": [
        "error",
        { name: "parseFloat", message: "No uses parseFloat: el dinero usa @/dinero." },
      ],
      "no-restricted-properties": [
        "error",
        {
          object: "Number",
          property: "parseFloat",
          message: "No uses Number.parseFloat: el dinero usa @/dinero.",
        },
      ],
      // Regla de oro 1 y 3: nada del ERP se importa; el contrato se copia en contratos/.
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@aspire/*", "**/Aspire-ERP/**"],
              message: "La tienda no importa código del ERP (CLAUDE.md, regla 1).",
            },
          ],
        },
      ],
    },
  },
]);
