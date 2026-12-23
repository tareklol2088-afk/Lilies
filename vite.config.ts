import { defineConfig } from "vite";

// The site is a static upload to Cloudflare Pages, so everything is relative.
export default defineConfig({
  base: "./",
  build: {
    target: "es2020",
    assetsInlineLimit: 0,
    sourcemap: false,
  },
  server: { host: "127.0.0.1", port: 5173 },
});
