import { sentryVitePlugin } from "@sentry/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import viteTsConfigPaths from "vite-tsconfig-paths";

// Local dev: the admin API Worker runs separately (see wrangler.jsonc in
// workers/admin-api). The SPA only ever calls relative /api/... paths, so dev
// needs to proxy them to that Worker.
const adminApiUrl = process.env.ADMIN_API_URL ?? "http://localhost:8787";

const config = defineConfig({
  plugins: [
    // this is the plugin that enables path aliases
    viteTsConfigPaths({
      projects: ["./tsconfig.json"],
    }),
    tailwindcss(),
    // SPA mode: no server runtime. The build prerenders one HTML shell that the
    // static-assets Worker serves for every route.
    tanstackStart({
      spa: {
        enabled: true,
        maskPath: "/",
        // emit the shell as index.html so Cloudflare's
        // `not_found_handling: single-page-application` can serve it
        prerender: { outputPath: "/index" },
      },
    }),
    viteReact({
      babel: {
        plugins: ["babel-plugin-react-compiler"],
      },
    }),
    sentryVitePlugin({
      org: "4510302228119552",
      project: "4510302242013264",
      telemetry: false,
    }),
  ],
  server: {
    host: "0.0.0.0",
    proxy: {
      "/api": {
        target: adminApiUrl,
        changeOrigin: false,
      },
    },
  },
});

export default config;
