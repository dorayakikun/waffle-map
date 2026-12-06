import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  define: {
    LOGIC_TYPE: JSON.stringify(process.env.npm_package_wafflemap_meshcalculator),
  },
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: [],
    exclude: ["node_modules", "dist", "e2e"],
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "html"],
    },
  },
});
