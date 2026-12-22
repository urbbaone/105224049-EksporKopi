import react from "@vitejs/plugin-react";
import { loadEnv } from "vite";
import tsconfigPaths from "vite-tsconfig-paths";
import { defineConfig } from "vitest/config";

export default defineConfig(({ mode }) => ({
  plugins: [tsconfigPaths()],
  test: {
    unstubGlobals: true,
    coverage: {
      provider: "v8",
      include: ["lib/**/*.ts", "app/**/actions.ts"],
      exclude: ["lib/prisma.ts", "lib/auth.ts"],
      reporter: ["text", "html"],
      thresholds: {
        lines: 70,
        branches: 60,
      },
    },
    projects: [
      {
        extends: true,
        plugins: [react()],
        test: {
          name: "unit",
          environment: "jsdom",
          include: ["{lib,app,components}/**/*.test.{ts,tsx}"],
        },
      },
      {
        extends: true,
        test: {
          name: "integrasi",
          environment: "node",
          include: ["tests/integrasi/**/*.test.ts"],
          env: loadEnv(mode, process.cwd(), ""),
          setupFiles: ["./tests/setup-integrasi.ts"],
          fileParallelism: false,
        },
      },
    ],
  },
}));
