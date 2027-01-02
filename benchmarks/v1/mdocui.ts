// Paired renderer replay of the frozen release. No generation or remote judging.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { page, unpack } from "./archive";
import { browserIssues, pair, read, trials, type Check } from "./evidence";
import { hash } from "./plan";
import { score, type Decision } from "./results";
import review from "./mdocui-review.json";

const archive = "benchmarks/archive/v1-release.json.gz";
assert.equal(
  hash(readFileSync(archive)),
  "f3208172e794e5d6b2aecbc75597d15656211bccb87aa7589812388684d16996",
);
const { id, files, report } = unpack("release");
const rows = report.rows.filter((r) => r.format === "mdocui");
assert.equal(rows.length, 264);
const variants = ["baseline", "version", "void"] as const;
const root = "output/mdocui";
const dir = (variant: string) => join(root, variant, id);
const current = dir("void");
const out = join(current, "rendered");

function run(variant: string, script: string, ...args: string[]) {
  execFileSync(
    process.execPath,
    ["--import", "tsx", "benchmarks/" + script + ".ts", id, ...args],
    {
      stdio: "inherit",
      env: {
        ...process.env,
        OPENAI_API_KEY: "",
        IUI_REPLAY_ROOT: join(root, variant),
      },
    },
  );
}

for (const variant of variants) {
  mkdirSync(dir(variant), { recursive: true });
  for (const f of ["outputs.jsonl", "started.jsonl", "manifest.json"])
    writeFileSync(join(dir(variant), f), files[f]);
  console.log("mdocUI", variant);
  run(
    variant,
    "openui/visual",
    "--v1",
    "--frozen-series",
    "--only=" + rows.map((r) => r.index).join(","),
    ...(variant === "baseline" ? [] : ["--mdocui=" + variant]),
  );
}
run("void", "v1/readability", "--mdocui-only");
assert.deepEqual(JSON.parse(read(join(current, "review/narrow.json"))), []);

// Compare both viewports. Use the benchmark digest to exclude transient chart
// tooltips and responsive axis ticks. Any new change needs explicit review.
function evidence(views: Check[]) {
  return views.map(
    ({ digest, controls, extra, charts, tables, numbered, clicked }) => ({
      digest,
      controls,
      extra,
      charts,
      tables,
      numbered,
      clicked,
    }),
  );
}
const changes = new Map<number, Decision>();
for (const { indices, pass, note } of review) {
  for (const index of indices) {
    assert.ok(!changes.has(index));
    changes.set(index, { pass, note });
  }
}
const original: Record<string, Decision> = JSON.parse(files["reviews.json"]);
const reviews: Record<string, Decision> = {};
const raw = trials(current);
for (const row of rows) {
  const r = raw[row.index];
  const [before, version, updated] = variants.map((v) => pair(dir(v), r));
  assert.equal(
    browserIssues(r, before).join(" / "),
    row.issues,
    "Baseline drift #" + row.index,
  );
  for (const views of [version, updated])
    assert.deepEqual(
      browserIssues(r, views),
      [],
      "Browser regression #" + row.index,
    );
  if (row.index === 145 || row.index === 340) {
    for (const c of version) assert.equal(c.tables + c.controls.length, 0);
    for (const c of updated) {
      assert.ok(c.tables > 0);
      assert.match(
        c.controls.join(" "),
        row.index === 145 ? /Request transfer/ : /Submit resource request/,
      );
    }
  }
  if (row.index === 408)
    for (const c of updated)
      assert.match(c.content, /Due date\n+January 15, 2027/);
  const decision = changes.get(row.index);
  if (!decision) {
    assert.ok(original[row.key], "Missing review #" + row.index);
    assert.deepEqual(
      evidence(updated),
      evidence(before),
      "Review changed evidence #" + row.index,
    );
  }
  reviews[row.key] = decision ?? original[row.key];
  changes.delete(row.index);
}
assert.equal(changes.size, 0);
writeFileSync(join(current, "reviews.json"), JSON.stringify(reviews, null, 2));
const result = score(current, id, undefined, "mdocui");
for (const r of result.rows) {
  const old = report.rows[r.index];
  assert.equal(r.key, old.key);
  assert.equal(r.protocol, old.protocol);
}
console.table(
  result.summary.map(({ track, n, browser, pass, stable, tokensPerPass }) => ({
    track,
    n,
    browser,
    pass,
    stable,
    tokensPerPass,
  })),
);
copyFileSync(archive, join(out, "archive.json.gz"));
page(current, result, out, true, false, "mdocui");
console.log("Open", join(out, "index.html"));
