import { replayOriginal } from "./baseline";
import {
  mkdirSync,
  existsSync,
  writeFileSync,
  readFileSync,
  readdirSync,
  copyFileSync,
  cpSync,
} from "node:fs";
import { gzipSync, gunzipSync } from "node:zlib";
import { join } from "node:path";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { read, trials } from "./evidence";
import { track, groups, type Group, hash } from "./plan";
import edits from "./renderer-review.json";
import { aggregate, score, type Report } from "./results";
import { checkContents } from "../../scripts/release-files";

const originalArchive = "benchmarks/archive/v1.json.gz";
const releaseArchive = "benchmarks/archive/v1-release.json.gz";
const archives = {
  original: originalArchive,
  release: releaseArchive,
  default: "benchmarks/archive/display-default.json.gz",
};
export type Edition = keyof typeof archives;
export function priorScores() {
  const { id, report } = unpack();
  assert.equal(id, edits.id);
  const updates = new Map(edits.edits.map((e) => [e.index, e]));
  const rows = report.rows.map((r) => {
    const edit = updates.get(r.index);
    if (!edit) return r;
    assert.equal(r.key, edit.key);
    return { ...r, pass: edit.passed };
  });
  const compared = aggregate(rows).summary;
  return report.summary.map((s, i) => {
    const fixed = compared[i];
    return {
      track: s.track,
      format: s.format,
      original: s.pass,
      originalStable: s.stable,
      fixed: fixed.pass,
      fixedStable: fixed.stable,
    };
  });
}
const inputs = [
  "started.jsonl",
  "outputs.jsonl",
  "manifest.json",
  "reviews.json",
];
const csvNames = groups.flatMap((g) =>
  ["summary", "bands", "results"].map((n) => g + "-" + n + ".csv"),
);
export function unpack(edition: Edition = "original") {
  const archive = archives[edition];
  const bytes = readFileSync(archive);
  checkContents(archive, bytes);
  const data = JSON.parse(gunzipSync(bytes).toString()) as {
    id: string;
    files: Record<string, string>;
    expected: Record<string, string>;
    report: Report;
    sources?: Record<string, string>;
  };
  assert.match(data.id, /^[0-9TZ-]+$/);
  assert.equal(data.report.id, data.id);
  if (edition === "default") {
    const m = JSON.parse(data.files["manifest.json"]);
    assert.equal(m.experiment, "display-default");
    for (const file of Object.keys(m.freeze).filter((k) =>
      k.startsWith("output/"),
    ))
      assert.equal(hash(data.sources?.[file] ?? ""), m.freeze[file], file);
  }
  return data;
}
export function page(
  dir: string,
  report: Report,
  out: string,
  images: boolean,
  comparison = false,
  edition?: Edition | "mdocui",
  linked = false,
) {
  const m = JSON.parse(read(join(dir, "manifest.json")));
  const answers = trials(dir);
  if (edition === "mdocui") {
    m.systems = { mdocui: m.systems.mdocui };
    m.systemTokens = { mdocui: m.systemTokens.mdocui };
    m.mdocuiRenderer = "0.13.0 + voidTags";
  }
  const content = {
    ...report,
    manifest: m,
    images,
    comparison,
    edition,
    linked,
    prior: edition === "release" ? priorScores() : undefined,
    answers: answers.map((a) => a.source),
  };
  const html = read("benchmarks/v1/report.html").replace("__BENCH_DATA__", () =>
    JSON.stringify(content)
      .replaceAll("<", "\\u003c")
      .replaceAll("&", "\\u0026"),
  );
  writeFileSync(join(out, "index.html"), html);
}
export function publishLocal(out: string) {
  exportEdition(join(out, "original"), "original");
  exportEdition(join(out, "default"), "default");
  exportEdition(out, "release");
}
function exportEdition(out: string, edition: Edition) {
  const archive = archives[edition];
  const { id, files, report, expected } = unpack(edition);
  const dir = join("output/bench-v1-explorer", id);
  mkdirSync(dir, { recursive: true });
  mkdirSync(out, { recursive: true });
  for (const f of inputs) writeFileSync(join(dir, f), files[f]);
  const images = join("output/replay-v1", id, "rendered", "images");
  const available =
    existsSync(images) &&
    report.rows.every((r) =>
      [390, 1100].every((w) =>
        existsSync(join(images, r.index + "-" + w + ".jpg")),
      ),
    );
  if (available) cpSync(images, join(out, "images"), { recursive: true });
  for (const f of csvNames) writeFileSync(join(out, f), expected[f]);
  copyFileSync(archive, join(out, "archive.json.gz"));
  const revised = join("output/renderer-replay", unpack().id, "rendered");
  const comparison = existsSync(join(revised, "index.html"));
  if (comparison && edition === "release") {
    const target = join(out, "renderer");
    mkdirSync(join(target, "images"), { recursive: true });
    copyFileSync(join(revised, "index.html"), join(target, "index.html"));
    cpSync(join(revised, "before"), join(target, "before"), {
      recursive: true,
    });
    for (const file of readdirSync(join(revised, "before"))) {
      if (/^\d+-(390|1100)\.jpg$/.test(file))
        copyFileSync(
          join(revised, "images", file),
          join(target, "images", file),
        );
    }
    for (const name of csvNames)
      copyFileSync(join(revised, name), join(target, name));
  }
  page(dir, report, out, available, comparison, edition, true);
}
export function liveReport(id: string) {
  assert.match(id, /^[0-9TZ-]+$/);
  const dir = join("output/bench-v1", id);
  const out = join(dir, "rendered");
  const report = score(dir, id);
  const files = Object.fromEntries(inputs.map((f) => [f, read(join(dir, f))]));
  const expected = Object.fromEntries(
    csvNames.map((f) => [f, read(join(out, f))]),
  );
  const bytes = gzipSync(JSON.stringify({ id, files, expected, report }), {
    level: 9,
  });
  checkContents(releaseArchive, bytes);
  writeFileSync(join(out, "archive.json.gz"), bytes);
  page(dir, report, out, true);
  console.log("Report", join(out, "index.html"));
  return bytes;
}
export function pack(id: string) {
  assert.match(id, /^[0-9TZ-]+$/);
  const dir = join("output/bench-v1", id);
  const manifest = JSON.parse(read(join(dir, "manifest.json")));
  for (const [f, sha] of Object.entries(manifest.freeze))
    assert.equal(hash(readFileSync(f)), sha, "Frozen file changed " + f);
  const bytes = liveReport(id);
  assert.notEqual(id, unpack().id);
  writeFileSync(releaseArchive, bytes, { flag: "wx" });
  console.log("Local reference written", bytes.length, hash(bytes));
}
export function replay(group?: Group, edition: Edition = "original") {
  const archive = archives[edition];
  const { id, files, expected, report: recorded, sources } = unpack(edition);
  const root =
    process.env.IUI_BASELINE_DIR ??
    (group ? "output/replay-v1-" + group : "output/replay-v1");
  const m = JSON.parse(files["manifest.json"]);
  if (edition === "original" && replayOriginal(m.freeze, root, group)) return;
  const dir = join(root, id);
  const out = join(dir, "rendered");
  mkdirSync(out, { recursive: true });
  for (const f of inputs) writeFileSync(join(dir, f), files[f]);
  for (const [file, sha] of Object.entries(m.freeze)) {
    if (
      !sources?.[file] &&
      (!existsSync(file) || hash(readFileSync(file)) !== sha)
    )
      console.warn("Changed since generation", file);
  }
  const selected = m.plan.flatMap((t: { brief: string }, i: number) =>
    !group || track(t.brief) === group ? [i] : [],
  );
  assert.equal(
    selected.length,
    (group === "ui" ? 184 : group === "everyday" ? 80 : 264) *
      (edition === "default" ? 1 : 5),
  );
  execFileSync(
    process.execPath,
    [
      "--import",
      "tsx",
      "benchmarks/openui/visual.ts",
      id,
      "--v1",
      ...(edition === "default" ? [] : ["--frozen-series"]),
      ...(group ? ["--only=" + selected.join(",")] : []),
    ],
    {
      env: { ...process.env, IUI_REPLAY_ROOT: root, OPENAI_API_KEY: "" },
      stdio: "inherit",
    },
  );
  const report = score(dir, id, group);
  if (edition === "default" && !group) assert.deepEqual(report, recorded);
  for (const f of csvNames) {
    if (group && !f.startsWith(group + "-")) continue;
    assert.ok(expected[f] === read(join(out, f)), "Mismatch " + f);
  }
  copyFileSync(archive, join(out, "archive.json.gz"));
  page(dir, report, out, true, false, edition);
  console.log(
    "Replayed and verified",
    selected.length,
    "answers. Open",
    join(out, "index.html"),
  );
}
