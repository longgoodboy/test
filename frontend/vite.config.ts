import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  envDir: "..",
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) {
            return undefined;
          }

          if (id.includes("@pixiv/three-vrm") || id.includes("/three/")) {
            return "vendor-three";
          }

          if (id.includes("pixi.js") || id.includes("cubism") || id.includes("live2d")) {
            return "vendor-live2d";
          }

          if (id.includes("framer-motion")) {
            return "vendor-motion";
          }

          return undefined;
        },
      },
    },
  },
});
