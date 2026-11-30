import { cpSync } from "node:fs";
import { defineConfig } from "vite";
import { feedbackStore } from "./scripts/feedback-store.mjs";

// The chinstrap.com replica (site.html) references its images from HTML
// strings at runtime ("assets/site/..."), which Vite can't see, so copy the
// folder into the build as-is.
const copySiteAssets = () => ({
  name: "copy-site-assets",
  apply: "build",
  writeBundle(options) {
    cpSync("assets/site", `${options.dir}/assets/site`, { recursive: true });
  },
});

export default defineConfig({
  plugins: [feedbackStore(), copySiteAssets()],
  build: {
    outDir: "dist/client",
    rollupOptions: { input: { web: "index.html", mobile: "mobile.html", site: "site.html" } },
  },
  server: {
    host: "0.0.0.0",
    open: "/index.html",
    allowedHosts: ["terminal.local"],
  },
});
