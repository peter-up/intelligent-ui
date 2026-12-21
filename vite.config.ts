import { resolve } from "node:path";
import ts from "./tsconfig.json" with { type: "json" };
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
  root: "apps/demo",
  publicDir: resolve("public"),
  resolve: {
    alias: Object.entries(ts.compilerOptions.paths)
      .sort(([a], [b]) => b.length - a.length)
      .map(([find, [file]]) => ({ find, replacement: resolve(file) })),
  },
  // Shared component definitions also run in Workers where window is unavailable.
  plugins: [tailwindcss(), react({ refreshInclude: /src\/app\/.*\.tsx?$/ })],
  build: {
    outDir: resolve("dist"),
    emptyOutDir: true,
    rolldownOptions: {
      input: [
        "index.html",
        "examples/embed.html",
        "examples/display.html",
        "examples/themes.html",
        "examples/standard.html",
      ].map((x) => resolve("apps/demo", x)),
    },
  },
  worker: { format: "es" },
  server: {
    cors: false,
    fs: {
      deny: [
        "**/.env",
        "**/.env.*",
        "**/.git/**",
        "**/.npmrc",
        "**/*.{pem,key,p12}",
        "**/output/**",
        "**/.playwright-cli/**",
      ],
    },
  },
});
