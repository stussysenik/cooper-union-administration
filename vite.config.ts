import { defineConfig } from "vite";
import angular from "@analogjs/vite-plugin-angular";

export default defineConfig({
  plugins: [
    angular({
      tsconfig: "./tsconfig.app.json",
    }),
  ],
  resolve: {
    alias: {
      "@core": "/src/app/core",
      "@simulation": "/src/app/simulation",
      "@shared": "/src/app/shared",
      "@machines": "/src/app/machines",
      "@services": "/src/app/services",
      "@student": "/src/app/student",
      "@faculty": "/src/app/faculty",
      "@admin": "/src/app/admin",
    },
  },
});
