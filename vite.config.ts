import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  // Repository project site: https://<owner>.github.io/<repo>/
  base: "/score/",
  plugins: [react()],
  server: { proxy: { "/api": "http://localhost:3001" } }
});
