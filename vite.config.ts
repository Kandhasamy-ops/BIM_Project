/* eslint-disable import/no-extraneous-dependencies */
import { defineConfig } from "vite";
import { copyFileSync, existsSync } from "fs";

export default defineConfig({
  base: "./",
  esbuild: {
    supported: {
      "top-level-await": true,
    },
  },
  plugins: [
    {
      name: "copy-ifc",
      writeBundle() {
        // Copy IFC file to dist folder root for easy access
        const srcPath = "src/HEALTHCARE_detached.ifc";
        const distPath = "dist/HEALTHCARE_detached.ifc";

        if (existsSync(srcPath)) {
          copyFileSync(srcPath, distPath);
          console.log("✅ IFC file copied to dist folder");
        } else {
          console.warn("⚠️ IFC file not found at:", srcPath);
        }
      },
    },
  ],
  // Ensure IFC files are served with correct MIME type
  server: {
    fs: {
      allow: [".."]
    }
  },
  preview: {
    fs: {
      allow: [".."]
    }
  },
  build: {
    rollupOptions: {
      external: [],
      output: {
        // Manual chunk splitting for better performance
        manualChunks: {
          // Three.js and related 3D libraries
          'three': ['three'],
          'web-ifc': ['web-ifc'],

          // ThatOpen components - split by functionality
          'thatopen-core': ['@thatopen/components'],
          'thatopen-front': ['@thatopen/components-front'],
          'thatopen-fragments': ['@thatopen/fragments'],
          'thatopen-ui': ['@thatopen/ui', '@thatopen/ui-obc'],
        },
        assetFileNames: (assetInfo) => {
          if (assetInfo.name && assetInfo.name.endsWith('.ifc')) {
            return 'assets/[name][extname]';
          }
          return 'assets/[name]-[hash][extname]';
        },
        chunkFileNames: 'assets/[name]-[hash].js',
        entryFileNames: 'assets/[name]-[hash].js'
      }
    },
    // Increase chunk size warning limit
    chunkSizeWarningLimit: 1000,
    // Enable source maps for debugging
    sourcemap: true
  }
});
