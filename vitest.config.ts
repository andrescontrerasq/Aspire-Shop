import path from "node:path";
import { defineConfig } from "vitest/config";

const alias = { "@": path.resolve(import.meta.dirname, "src") };

// Cobertura de la lógica de dominio (ADR 0001; docs/guias/tdd.md). Todo `src` cuenta salvo esta lista:
// un archivo nuevo entra solo. Lo excluido es pantalla o conexión con Next y se prueba con las e2e.
const FUERA_DEL_DOMINIO = [
  "**/*.test.ts",
  "src/app/**",
  "src/componentes/**",
  "src/proxy.ts",
  "src/instrumentation.ts",
  // Comandos.
  "**/*-cli.ts",
  "src/db/migrar.ts",
  // Acciones de servidor y lo que arma sus dependencias (sesión, entorno, base, límites).
  "**/accion.ts",
  "**/acciones*.ts",
  "**/servidor.ts",
  "**/estado.ts",
  "src/carrito/consultas-erp.ts",
  "src/catalogo/actual.ts",
  "src/cuentas/sesion.ts",
  "src/cuentas/solicitud.ts",
];

export default defineConfig({
  test: {
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      exclude: FUERA_DEL_DOMINIO,
      reporter: [["text", { skipFull: true }], "text-summary"],
      thresholds: {
        lines: 90,
        branches: 85,
        // Las carpetas donde un error cuesta dinero o expone datos no se esconden en el promedio.
        "src/dinero/**": { lines: 80 },
        "src/pedidos/**": { lines: 80 },
        "src/puntos/**": { lines: 80 },
        "src/cuentas/**": { lines: 80 },
        "src/eventos/**": { lines: 80 },
        "src/reconciliacion/**": { lines: 80 },
      },
    },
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
