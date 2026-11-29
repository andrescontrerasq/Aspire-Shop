import path from "node:path";
import { defineConfig } from "vitest/config";

const alias = { "@": path.resolve(import.meta.dirname, "src") };

export default defineConfig({
  test: {
    projects: [
      {
        resolve: { alias },
        test: {
          name: "unitarias",
          include: ["src/**/*.test.ts", "contratos/**/*.test.ts"],
          exclude: ["**/*.int.test.ts"],
          environment: "node",
        },
      },
      {
        // Contra una base PostgreSQL real (ADR 0001): `pnpm db:up` antes de correrlas.
        resolve: { alias },
        test: {
          name: "integracion",
          include: ["src/**/*.int.test.ts"],
          environment: "node",
          fileParallelism: false,
        },
      },
    ],
  },
});
