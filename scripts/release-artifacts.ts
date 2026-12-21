import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  mkdtempSync,
  readFileSync,
  writeFileSync,
  readdirSync,
  rmSync,
  copyFileSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { checkContents } from "./release-files";
import pkg from "../packages/react/package.json";
import root from "../package.json";
assert.equal(root.version, pkg.version);
assert.ok(root.private);
const name = "intelligent-ui-" + pkg.version;
const source = name + ".zip",
  tar = "intelligent-ui-react-" + pkg.version + ".tgz",
  site = name + "-site.zip";
const artifact = (f: string) => resolve("output", f);
const bytes = (f: string) => readFileSync(artifact(f));
const list = (file: string) =>
  execFileSync("tar", ["-tf", file], { encoding: "utf8" }).trim().split("\n");
const checkPath = (name: string) =>
  assert.ok(
    !/(^|\/)(?:\.\.|\.env(?!\.example$)|\.git(?:\/|$)|node_modules|\.npmrc|output|\.vercel)(?:\/|$|[.])/.test(
      name,
    ),
    "Unexpected path " + name,
  );
for (const f of execFileSync("unzip", ["-Z1", artifact(source)], {
  encoding: "utf8",
})
  .trim()
  .split("\n"))
  checkPath(f);
const sdkFiles = list(artifact(tar));
for (const f of sdkFiles) {
  checkPath(f);
  assert.ok(
    /^package\/(dist\/|licenses\/|package\.json$|README\.md$|LICENSE$|NOTICE\.md$)/.test(
      f,
    ),
    f,
  );
}
for (const entry of Object.values(pkg.exports)) {
  for (const dest of typeof entry === "string" ? [entry] : Object.values(entry))
    assert.ok(sdkFiles.includes("package/" + dest.slice(2)), dest);
}
const web = "apps/web/dist";
for (const file of [tar])
  assert.ok(
    readFileSync(join(web, file)).equals(bytes(file)),
    "Rebuild site downloads",
  );
for (const file of readdirSync(web, { recursive: true, encoding: "utf8" })) {
  checkPath(file);
  assert.ok(
    !/^(data\/|archive-|trial\.|.*\.zip$|.*\.csv$)/.test(file),
    "Benchmark or source in Pages: " + file,
  );
  if (/\.(?:js|html|css|txt|json|csv|svg)$/.test(file))
    checkContents(file, readFileSync(join(web, file)));
}
const tmp = mkdtempSync(join(tmpdir(), "intelligent-release-"));
try {
  execFileSync("tar", ["-xzf", artifact(tar), "-C", tmp]);
  for (const f of sdkFiles) checkContents(f, readFileSync(join(tmp, f)));
  const archive = join(tmp, site);
  execFileSync("zip", ["-qr", archive, "."], { cwd: web });
  execFileSync("unzip", ["-tq", archive]);
  copyFileSync(archive, artifact(site));
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
const hashes =
  [source, tar, site]
    .map((f) => createHash("sha256").update(bytes(f)).digest("hex") + "  " + f)
    .join("\n") + "\n";
writeFileSync(artifact("SHA256SUMS"), hashes);
console.log("Verified SDK, source and static site\n" + hashes);
