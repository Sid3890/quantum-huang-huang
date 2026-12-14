import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)) } },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: "logic",
          exclude: ["**/node_modules/**", "**/.next/**", "**/*.ui.test.tsx"],
        },
      },
      {
        extends: true,
        test: {
          name: "interaction",
          environment: "jsdom",
          include: ["tests/*.ui.test.tsx"],
        },
      },
    ],
  },
});
