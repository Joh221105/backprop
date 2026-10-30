import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The UI lives in src/web. The Node server (src/server/main.ts) serves the
// API and, in dev, mounts Vite as middleware; in production it serves dist/web.
export default defineConfig({
  root: "src/web",
  plugins: [react()],
  build: {
    outDir: "../../dist/web",
    emptyOutDir: true,
    // One local bundle (React, markdown, KaTeX); size is not a concern offline.
    chunkSizeWarningLimit: 1500,
  },
});
