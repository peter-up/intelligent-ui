import { execFileSync } from "node:child_process";
import {
  readFileSync,
  writeFileSync,
  existsSync,
  mkdirSync,
  copyFileSync,
  rmSync,
} from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build, type Plugin } from "esbuild";
import { build as viteBuild } from "vite";
import tailwind from "@tailwindcss/vite";
import pkg from "../packages/react/package.json";
import paths from "../tsconfig.json";
import source from "../third_party/generative-ui-bench/catalog/public-catalog.json";

const root = "packages/react",
  dist = root + "/dist",
  read = (p: string) => readFileSync(p, "utf8");
rmSync(dist, { force: true, recursive: true });
mkdirSync(root + "/licenses", { recursive: true });
copyFileSync("LICENSE", root + "/LICENSE");
for (const [from, to] of [
  ["third_party/shadcn-LICENSE.txt", "shadcn.txt"],
  ["node_modules/json5/LICENSE.md", "json5.md"],
  ["third_party/generative-ui-bench/LICENSE-DATA.md", "catalog.md"],
  ["third_party/lucide-LICENSE.txt", "lucide.txt"],
  ...[
    "quickjs-emscripten",
    "quickjs-emscripten-core",
    "@jitl/quickjs-wasmfile-release-sync",
    "@jitl/quickjs-ffi-types",
    "linkedom",
    "tailwindcss",
    "tw-animate-css",
    "react-day-picker",
    "zod",
  ].map((n) => [
    "node_modules/" + n + "/LICENSE",
    n.split("/").at(-1) + ".txt",
  ]),
])
  copyFileSync(from, root + "/licenses/" + to);
writeFileSync(
  root + "/NOTICE.md",
  read("NOTICE.md").split("## Billing replay")[0] +
    "Includes components adapted from [shadcn/ui](https://github.com/shadcn-ui/ui) and contracts derived from the [Generative UI Bench](https://github.com/thesysdev/generative-ui-bench) reference catalog by Thesys Inc. under CC BY 4.0. The SDK adds TypeScript contracts, examples, validation and rendering. See licenses/ for the catalog, worker and UI notices.\n",
);
const entries: Record<string, string> = {};
for (const [key, config] of Object.entries(pkg.exports)) {
  if (typeof config === "string") continue;
  const path = (pkg.name +
    key.slice(1)) as keyof typeof paths.compilerOptions.paths;
  entries[config.import.slice(7, -3)] = paths.compilerOptions.paths[path][0];
}
const embed: Plugin = {
  name: "sdk-assets",
  setup(b) {
    b.onLoad({ filter: /server\/(prompt|state-injection)\.ts$/ }, (args) => ({
      loader: "ts",
      contents: read(args.path)
        .replace(/import \{ readFileSync \} from "node:fs";/g, "")
        .replace(
          /readFileSync\(\s*new URL\("([^"]+\.md)", import.meta.url\),\s*"utf8",?\s*\)/g,
          (_, p) => JSON.stringify(read(resolve(dirname(args.path), p))),
        ),
    }));
    b.onLoad({ filter: /(client\.ts|InteractiveHTML\.tsx)$/ }, (args) => ({
      loader: "tsx",
      contents: read(args.path).replace(
        /new URL\("(?:\.\/|\.\.\/runtime\/)((?:html\.)?worker)\.ts"/g,
        'new URL("./$1.js"',
      ),
    }));
  },
};
await build({
  entryPoints: entries,
  outdir: dist,
  bundle: true,
  format: "esm",
  platform: "neutral",
  target: "es2022",
  jsx: "automatic",
  splitting: true,
  chunkNames: "shared-[hash]",
  packages: "external",
  plugins: [embed],
});
// Deliver standalone module workers. The WASM is local to each worker, and
// is never fetched or parsed on the display-only path.
const workerAssets: Plugin = {
  name: "worker-assets",
  setup(b) {
    b.onResolve({ filter: /\?raw$/ }, ({ path, resolveDir }) => {
      const file = path.slice(0, -4);
      return {
        path: file.startsWith(".")
          ? resolve(resolveDir, file)
          : fileURLToPath(import.meta.resolve(file)),
        namespace: "text",
      };
    });
    b.onLoad({ filter: /.*/, namespace: "text" }, ({ path }) => ({
      contents: read(path),
      loader: "text",
    }));
    b.onLoad({ filter: /runtime\/wasm.ts$/ }, () => ({
      loader: "ts",
      contents: `
 import {newQuickJSWASMModuleFromVariant,newVariant} from "quickjs-emscripten-core"
 import sync from "@jitl/quickjs-wasmfile-release-sync"
 import binary from "@jitl/quickjs-wasmfile-release-sync/wasm"
 export function loadWasm(){return newQuickJSWASMModuleFromVariant(newVariant(sync,{wasmBinary:binary.buffer}))}`,
    }));
  },
};
await build({
  entryPoints: [
    root + "/src/runtime/worker.ts",
    root + "/src/runtime/html.worker.ts",
  ],
  outdir: dist,
  bundle: true,
  format: "esm",
  platform: "browser",
  define: { "import.meta.url": "self.location.href" },
  target: "es2022",
  minify: true,
  loader: { ".wasm": "binary" },
  plugins: [workerAssets],
});
await viteBuild({
  configFile: false,
  publicDir: false,
  plugins: [tailwind()],
  logLevel: "error",
  build: {
    outDir: dist,
    emptyOutDir: false,
    cssCodeSplit: true,
    rolldownOptions: {
      input: root + "/src/react/styles.css",
      output: { assetFileNames: "styles.css" },
    },
  },
});

// Only emit declarations reachable from exported entry points. Explicit .js
// paths also resolve under NodeNext without the monorepo's TS path aliases.
const temp = root + "/dist/internal";
execFileSync("tsc", ["-p", root + "/tsconfig.build.json", "--outDir", temp], {
  stdio: "inherit",
});
const seen = new Set<string>();
function declare(file: string) {
  if (seen.has(file)) return;
  seen.add(file);
  const path = join(temp, file);
  const text = read(path)
    .replace(
      /import source from ".*public-catalog.json";/,
      "declare const source: Record<" +
        Object.keys(source)
          .map((x) => JSON.stringify(x))
          .join(" | ") +
        ", unknown>;",
    )
    .replace(/(from |import\(|import )"(\.[^"]*)"/g, (_, prefix, ref) => {
      const target = ref.replace(/\.js$/, "");
      const end = existsSync(resolve(dirname(path), target + ".d.ts"))
        ? ""
        : "/index";
      declare(join(dirname(file), target + end + ".d.ts"));
      return prefix + '"' + target + end + '.js"';
    });
  const output = join(dist, "types", file);
  mkdirSync(dirname(output), { recursive: true });
  writeFileSync(output, text);
}
for (const value of Object.values(pkg.exports))
  if (typeof value !== "string")
    declare(value.types.slice("./dist/types/".length));
rmSync(temp, { recursive: true, force: true });
console.log(
  pkg.name,
  pkg.version,
  Object.keys(entries).length,
  "ESM entries,",
  seen.size,
  "declaration files",
);
