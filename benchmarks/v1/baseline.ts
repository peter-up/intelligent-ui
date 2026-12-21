import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { gunzipSync } from "node:zlib";
import assert from "node:assert/strict";
import { releaseFiles } from "../../scripts/release-files";
import { hash, type Group } from "./plan";

// Keep the original renderer and the runtime diagnostics together. Run them
// from a disposable checkout, without patching the SDK in the user's tree.
export function replayOriginal(
  freeze: Record<string, string>,
  root: string,
  group?: Group,
) {
  const originals: Record<string, string> = JSON.parse(
    gunzipSync(
      readFileSync("benchmarks/archive/v1-original.json.gz"),
    ).toString(),
  );
  for (const [path, source] of Object.entries(originals))
    assert.equal(hash(source), freeze[path], path);
  if (Object.keys(originals).every((p) => hash(readFileSync(p)) === freeze[p]))
    return false;
  assert.ok(!process.env.IUI_BASELINE_DIR, "Baseline source mismatch");
  mkdirSync("output", { recursive: true });
  const dir = mkdtempSync(resolve("output", "v1-original-"));
  try {
    for (const [path, bytes] of releaseFiles(process.cwd())) {
      const target = join(dir, path);
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, originals[path] ?? bytes);
    }
    for (const path of [
      "node_modules",
      "benchmarks/node_modules",
      "packages/react/node_modules",
    ]) {
      if (existsSync(path))
        symlinkSync(resolve(path), join(dir, path), "junction");
    }
    execFileSync(
      process.execPath,
      [
        "--import",
        "tsx",
        "benchmarks/v1/cli.ts",
        "original",
        ...(group ? [group] : []),
      ],
      {
        cwd: dir,
        env: {
          ...process.env,
          OPENAI_API_KEY: "",
          IUI_BASELINE_DIR: resolve(root),
        },
        stdio: "inherit",
      },
    );
    return true;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
