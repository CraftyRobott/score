import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
const here = dirname(fileURLToPath(import.meta.url));
export default defineConfig({
  root: here,
  plugins: [react()],
  base: "./",
  server: { host: "127.0.0.1", port: 4174, strictPort: true, fs: { allow: [resolve(here, "..")] } },
  build: { outDir: resolve(here, "../dist-studio"), emptyOutDir: true }
});