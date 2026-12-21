import { verifyPollActions } from "./syntax-regression";
import { execFileSync } from "node:child_process";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { join } from "node:path";
import assert from "node:assert/strict";
import syntax from "../archive/syntax-review.json";
import { validatePlan, everydayArms } from "./plan";

const { id, files, summary } = JSON.parse(
  gunzipSync(readFileSync("benchmarks/archive/everyday.json.gz")).toString(),
);
assert.match(id, /^[0-9TZ-]+$/);
const m = JSON.parse(files["manifest.json"]);
assert.equal(m.experiment, "everyday-display");
validatePlan(m.plan, everydayArms);
// Original decisions remain in the archive. Both browser checks still run.
const { everyday: reference } = JSON.parse(
  gunzipSync(
    readFileSync("benchmarks/archive/syntax-replay.json.gz"),
  ).toString(),
);
assert.equal(id, syntax.everyday.id);
assert.equal(id, reference.id);
const expected = reference.expected;
const reviews = JSON.parse(files["reviews.json"]);
for (const { index, key, brief, pass } of syntax.everyday.reviews) {
  assert.equal(summary.rows[index].key, key);
  assert.equal(summary.rows[index].brief, brief);
  assert.equal(summary.rows[index].pass, false);
  assert.notEqual(reviews[key], "pass");
  assert.equal(pass, true);
  reviews[key] = "pass";
}
files["reviews.json"] = JSON.stringify(reviews);
const root = "output/replay-everyday";
const dir = join(root, id);
mkdirSync(dir, { recursive: true });
for (const f of [
  "manifest.json",
  "started.jsonl",
  "outputs.jsonl",
  "reviews.json",
])
  writeFileSync(join(dir, f), files[f]);
for (const task of [
  "benchmarks/openui/visual.ts",
  "benchmarks/everyday/report.ts",
])
  execFileSync(process.execPath, ["node_modules/tsx/dist/cli.mjs", task, id], {
    env: { ...process.env, OPENAI_API_KEY: "", IUI_REPLAY_ROOT: root },
    stdio: "inherit",
  });
for (const f of ["summary.csv", "results.csv"])
  assert.ok(
    readFileSync(join(dir, "rendered", f), "utf8") === expected[f],
    "Replay mismatch in " + f,
  );
await verifyPollActions(
  root,
  files["outputs.jsonl"]
    .trim()
    .split("\n")
    .map((s: string) => JSON.parse(s)),
);
console.log(
  "Verified all everyday display rows and summaries. Open " +
    dir +
    "/rendered/index.html",
);
