import { defineConfig } from "vite";
import { feedbackStore } from "./scripts/feedback-store.mjs";

export default defineConfig({
  plugins: [feedbackStore()],
  build: {
    outDir: "dist/client",
    rollupOptions: { input: { web: "index.html", mobile: "mobile.html" } },
  },
  server: {
    host: "0.0.0.0",
    open: "/index.html",
    allowedHosts: ["terminal.local"],
  },
});
