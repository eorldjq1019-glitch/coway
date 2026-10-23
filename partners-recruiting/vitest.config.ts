import { defineConfig } from "vitest/config";
import path from "path";

const templateRoot = path.resolve(import.meta.dirname);

export default defineConfig({
  root: templateRoot,
  resolve: {
    alias: {
      "@": path.resolve(templateRoot, "client", "src"),
      "@shared": path.resolve(templateRoot, "shared"),
      "@assets": path.resolve(templateRoot, "attached_assets"),
    },
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: "node",
          environment: "node",
          setupFiles: ["./vitest.setup.ts"],
          include: [
            "server/**/*.test.ts",
            "server/**/*.spec.ts",
            "client/**/*.test.ts",
            "client/**/*.spec.ts",
            "client/**/*.spec.tsx",
            "shared/**/*.test.ts",
            "scripts/check-brand.test.mjs",
            "scripts/build-route-heads.test.mjs",
          ],
        },
      },
      {
        extends: true,
        test: {
          name: "jsdom",
          environment: "jsdom",
          setupFiles: ["./vitest.setup.ts"],
          include: ["client/**/*.test.tsx"],
        },
      },
    ],
  },
});
