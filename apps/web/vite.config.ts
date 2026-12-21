import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
export default defineConfig({
  base: "./",
  publicDir: "generated",
  envDir: false,
  plugins: [react()],
  resolve: {
    alias: [
      {
        find: /^esbuild$/,
        replacement: fileURLToPath(
          new URL("./src/transform.ts", import.meta.url),
        ),
      },
    ],
  },
  server: {
    host: "127.0.0.1",
    fs: {
      deny: [
        "**/.env*",
        "**/.git/**",
        "**/.npmrc",
        "**/output/**",
        "**/*.{pem,key,p12}",
      ],
    },
  },
  build: {
    sourcemap: false,
    license: { fileName: "third-party-licenses.md" },
    rolldownOptions: { input: ["index.html"] },
  },
});
