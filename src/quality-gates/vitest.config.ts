import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    name: "quality-gates",
    include: ["test/**/*.test.ts"],
  },
});
