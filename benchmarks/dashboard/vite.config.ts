import { resolve } from "node:path";
import { defineConfig } from "vite";
import root from "../../vite.config.ts";
export default defineConfig({
  root: "benchmarks/dashboard",
  base: "./",
  envDir: false,
  publicDir: resolve("output/benchmark-data"),
  plugins: root.plugins,
  resolve: root.resolve,
  worker: root.worker,
  build: {
    outDir: resolve("output/benchmark"),
    emptyOutDir: true,
    license: { fileName: "third-party-licenses.md" },
    rolldownOptions: {
      input: ["index.html", "trial.html"].map((f) =>
        resolve("benchmarks/dashboard", f),
      ),
    },
  },
});
