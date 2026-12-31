import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Relative base so the site works from any GitHub Pages subpath.
export default defineConfig({
  base: "./",
  plugins: [react()],
  build: { outDir: "dist", emptyOutDir: true, sourcemap: false, assetsInlineLimit: 0 },
});
