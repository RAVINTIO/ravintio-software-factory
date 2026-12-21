import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    name: "model-gateway",
    include: ["test/**/*.test.ts"],
  },
});
