/// <reference types="vitest" />
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globals: true,
    environment: "node",
  },
  resolve: {
    alias: {
      "@core": "/src/app/core",
      "@simulation": "/src/app/simulation",
      "@shared": "/src/app/shared",
      "@machines": "/src/app/machines",
      "@services": "/src/app/services",
    },
  },
});
