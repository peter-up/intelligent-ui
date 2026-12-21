import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";
import { checkContents } from "../../scripts/release-files";
import { unpack } from "./archive";
import { browserIssues, pair, read, trials } from "./evidence";
import { groups, hash, manifest } from "./plan";
import rechecks from "./series-review.json";
import { csv, score, type Report, type Decision } from "./results";

const [command, arg] = process.argv.slice(2);
const updated = command === "current";
const root = updated
  ? "output/replay-series"
  : command === "snapshot"
    ? "output/type-study"
    : "output/replay-types";
const archive = "benchmarks/archive/display-types.json.gz";
const baseline = unpack("release");
const inputs = [
  "manifest.json",
  "started.jsonl",
  "outputs.jsonl",
  "reviews.json",
];

function render(id: string, indices?: number[]) {
  execFileSync(
    process.execPath,
    [
      "--import",
      "tsx",
      "benchmarks/openui/visual.ts",
      id,
      "--v1",
      ...(updated ? [] : ["--frozen-series"]),
      ...(indices ? ["--only=" + indices.join(",")] : []),
    ],
    {
      stdio: "inherit",
      env: { ...process.env, OPENAI_API_KEY: "", IUI_REPLAY_ROOT: root },
    },
  );
}
function restore(id: string, files: Record<string, string>) {
  assert.match(id, /^[0-9TZ-]+$/);
  const dir = join(root, id);
  mkdirSync(dir, { recursive: true });
  for (const key of inputs) writeFileSync(join(dir, key), files[key]);
  return dir;
}
type Snapshot = { id: string; files: Record<string, string>; report: Report };
function study(): Snapshot {
  if (command === "snapshot" && arg) {
    assert.match(arg, /^[0-9TZ-]+$/);
    const dir = join(root, arg);
    const files = Object.fromEntries(
      inputs.map((f) => [f, read(join(dir, f))]),
    );
    const frozen = JSON.parse(files["manifest.json"]);
    assert.deepEqual(frozen, manifest(true));
    const report = score(dir, arg);
    const bytes = gzipSync(JSON.stringify({ id: arg, files, report }), {
      level: 9,
    });
    checkContents(archive, bytes);
    writeFileSync(archive, bytes, { flag: "wx" });
    console.log("Snapshot", hash(bytes));
    return { id: arg, files, report };
  }
  assert.ok(command === "replay" || updated);
  const bytes = readFileSync(archive);
  checkContents(archive, bytes);
  const saved: Snapshot = JSON.parse(gunzipSync(bytes).toString());
  const dir = restore(saved.id, saved.files);
  render(saved.id);
  if (!updated) assert.deepEqual(score(dir, saved.id), saved.report);
  return saved;
}
const saved = study();
const { id, files } = saved;
const before = JSON.parse(baseline.files["manifest.json"]);
const after = JSON.parse(files["manifest.json"]);
assert.equal(after.experiment, "display-types");
assert.notEqual(id, baseline.id);
assert.deepEqual(
  {
    ...before,
    plan: before.plan.filter((t: { format: string }) => t.format === "display"),
    systems: after.systems,
    systemTokens: after.systemTokens,
    experiment: after.experiment,
    freeze: after.freeze,
  },
  after,
);

// Keep grades separate from rendering. Reviewed changes are keyed by the
// original batch, index and reply. Unexpected browser changes fail replay.
const reviewed = new Set<string>();
function regrade(dir: string, snapshot: Snapshot) {
  if (!updated) return snapshot.report;
  const old: Record<string, Decision> = JSON.parse(
    snapshot.files["reviews.json"],
  );
  const decisions: Record<string, Decision> = {};
  const edits: Record<string, string> = rechecks;
  const trialsByIndex = trials(dir);
  const rows = snapshot.report.rows.filter((r) => r.format === "display");
  for (const row of rows) {
    if (edits[row.key]) {
      assert.equal(row.pass, false);
      reviewed.add(row.key);
      decisions[row.key] = { pass: true, note: edits[row.key] };
    } else if (old[row.key]) decisions[row.key] = old[row.key];
  }
  writeFileSync(join(dir, "reviews.json"), JSON.stringify(decisions));
  const result = score(dir, snapshot.id, undefined, "display");
  for (const [i, r] of result.rows.entries()) {
    const prev = rows[i];
    assert.equal(r.key, prev.key);
    if (!edits[r.key]) {
      assert.equal(r.pass, prev.pass);
      assert.equal(r.issues, prev.issues);
    } else {
      const views = pair(dir, trialsByIndex[r.index]);
      if (prev.browser) {
        for (const v of views) assert.doesNotMatch(v.content, /## |\*\*/);
      } else assert.match(r.repairs, /array-brackets|nest-data/);
    }
  }
  return result;
}
const previous = restore(baseline.id, baseline.files);
const current = join(root, id);
const out = join(current, "comparison");
const report = regrade(current, saved);
const prior = baseline.report.rows.filter((r) => r.format === "display");
render(
  baseline.id,
  prior.map((r) => r.index),
);
const previousReport = regrade(previous, baseline);
if (updated) assert.equal(reviewed.size, Object.keys(rechecks).length);
function screenshots(dir: string, rows: Report["rows"], folder: string) {
  const raw = trials(dir);
  const answers: Record<number, string> = {};
  mkdirSync(join(out, folder), { recursive: true });
  for (const r of rows) {
    const reply = raw[r.index];
    assert.equal(browserIssues(reply, pair(dir, reply)).join(" / "), r.issues);
    answers[r.index] = reply.source;
    for (const w of [390, 1100]) {
      const name = r.index + "-" + w + ".jpg";
      copyFileSync(join(dir, "rendered/images", name), join(out, folder, name));
    }
  }
  return answers;
}
const answers = {
  release: screenshots(
    previous,
    previousReport.rows.filter((r) => r.format === "display"),
    "release",
  ),
  display: screenshots(current, report.rows, "images"),
};
function merge<T extends { format: string }>(old: T[], fresh: T[]) {
  return [
    ...old
      .filter((r) => r.format === "display")
      .map((r) => ({ ...r, format: "release" })),
    ...fresh,
  ];
}
const data = {
  id,
  study: true,
  updated,
  images: true,
  answers,
  manifest: {
    ...after,
    baselineId: baseline.id,
    systems: { release: before.systems.display, ...after.systems },
    systemTokens: {
      release: before.systemTokens.display,
      ...after.systemTokens,
    },
  },
  rows: merge(previousReport.rows, report.rows),
  summary: merge(previousReport.summary, report.summary),
  bands: merge(previousReport.bands, report.bands),
};
for (const track of groups) {
  for (const [name, rows] of Object.entries({
    results: data.rows,
    summary: data.summary,
    bands: data.bands,
  }))
    writeFileSync(
      join(out, track + "-" + name + ".csv"),
      csv(rows.filter((r) => r.track === track)),
    );
}
copyFileSync(archive, join(out, "archive.json.gz"));
copyFileSync(
  "benchmarks/archive/v1-release.json.gz",
  join(out, "release.json.gz"),
);
const html = read("benchmarks/v1/report.html").replace("__BENCH_DATA__", () =>
  JSON.stringify(data).replaceAll("<", "\\u003c").replaceAll("&", "\\u0026"),
);
writeFileSync(join(out, "index.html"), html);
console.table(
  data.summary.map(
    ({ track, format, n, pass, stable, system, input, output, total }) => ({
      track,
      format,
      n,
      pass,
      stable,
      system,
      input,
      output,
      total,
    }),
  ),
);
console.log("Open", join(out, "index.html"));
