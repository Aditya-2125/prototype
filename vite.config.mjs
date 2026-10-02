import { defineConfig } from "vite";

export default defineConfig({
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
