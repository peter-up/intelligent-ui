import { lstatSync, readdirSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { join } from "node:path";

const roots = [
  ".editorconfig",
  ".env.example",
  ".gitattributes",
  ".gitignore",
  ".nvmrc",
  "LICENSE",
  "NOTICE.md",
  "README.md",
  "README.zh-CN.md",
  "RESEARCH.md",
  "SECURITY.md",
  "CONTRIBUTING.md",
  "CHANGELOG.md",
  "replay.mjs",
  "REPRODUCE.md",
  "package.json",
  "package-lock.json",
  "tsconfig.json",
  "vite.config.ts",
];
const directories = [
  ".github",
  "docs",
  "apps",
  "benchmarks",
  "fixtures",
  "prompts",
  "public",
  "scripts",
  "packages",
  "tests",
  "third_party",
];
const binaryAssets = new Set([
  "public/sky.webp",
  "public/ridge.webp",
  "docs/assets/preview.png",
  "docs/assets/playground.png",
  "docs/assets/chat-demo.png",
  "docs/assets/embed.png",
]);
const textFile =
  /(?:\.(?:ts|tsx|js|mjs|md|css|html|json|dil|txt|svg|yml)|\/LICENSE)$/;

const archive = (f: string) =>
  /^benchmarks\/archive\/(138|552|920|prompts|sdk|sdk-v2|abc|mixed|daily|everyday|syntax-replay|v1|v1-original|v1-release|display-types|display-default)\.json\.gz$/.test(
    f,
  );
export function checkContents(file: string, bytes: Buffer) {
  if (binaryAssets.has(file)) return;
  const raw =
    file === "fixtures/billing.sse.gz" || archive(file)
      ? gunzipSync(bytes, { maxOutputLength: 24_000_000 })
      : bytes;
  const text = raw.toString("utf8");
  const rules = [
    /\bsk-[A-Za-z0-9_-]{24,}/,
    /\b(?:github_pat_|gh[pousr]_)[a-zA-Z0-9_]{20,}/,
    /-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----/,
    /\bBearer\s+[A-Za-z0-9_.-]{24,}/i,
    /^\s*(?:export\s+)?(?:OPENAI_API_KEY|[A-Z_]+_TOKEN)[ \t]*=[ \t]*\S/m,
    /(?:\/Users|\/home)\/[a-zA-Z0-9_.-]+\//,
    /[A-Z]:\\Users\\[^\\]+\\/i,
  ];
  if (raw.includes(0) || rules.some((re) => re.test(text)))
    throw Error("Review sensitive or binary content in " + file);
  if (
    file.startsWith("fixtures/") &&
    /\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b|\b[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}\b|"(?:authorization|cookie|session_id)"/i.test(
      text,
    )
  )
    throw Error("Review identifiers in " + file);
}

export function releaseFiles(root: string) {
  const result = new Map<string, Buffer>();
  function collect(file: string) {
    const path = join(root, file);
    const stat = lstatSync(path);
    if (stat.isSymbolicLink()) throw Error("Symlink excluded: " + file);
    if (stat.isDirectory()) {
      for (const child of readdirSync(path).sort()) {
        if (
          ["packages/react", "apps/web", "apps/demo", "benchmarks"].includes(
            file,
          ) &&
          ["dist", "node_modules"].includes(child)
        )
          continue;
        if (
          file === "packages/react" &&
          ["LICENSE", "licenses", "NOTICE.md"].includes(child)
        )
          continue;
        if (file === "apps/web" && child === "generated") continue;
        if (child === ".DS_Store") continue;
        if (child.startsWith(".") || child === "node_modules")
          throw Error("Unexpected path under " + file);
        collect(file + "/" + child);
      }
      return;
    }
    if (
      !stat.isFile() ||
      (!roots.includes(file) &&
        !binaryAssets.has(file) &&
        file !== "fixtures/billing.sse.gz" &&
        !archive(file) &&
        !/^benchmarks\/v1\/default-(questions|summary)\.csv$/.test(file) &&
        !textFile.test(file))
    )
      throw Error("Unrecognized release file: " + file);
    const bytes = readFileSync(path);
    checkContents(file, bytes);
    result.set(file, bytes);
  }
  for (const name of [...roots, ...directories]) collect(name);
  return result;
}
