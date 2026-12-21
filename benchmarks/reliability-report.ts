import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { getEncoding } from "js-tiktoken";
import { formats } from "./comparison";
import { grade } from "./prompt-grading";
import { orderedCases } from "./reliability-cases";
import { groups } from "./prompt-cases";
import {
  pair,
  summarizeReliability,
  type Observation,
} from "./reliability-summary";

const run = process.argv[2];
if (!run || !/^[\dTZ-]+$/.test(run)) throw Error("Provide a completed run ID");
const dir = join("output", "reliability", run);
const read = (name: string) => readFileSync(join(dir, name), "utf8");
const write = (name: string, data: string) =>
  writeFileSync(join(dir, name), data);
const lines = (name: string) =>
  read(name)
    .trim()
    .split("\n")
    .map((s) => JSON.parse(s));
const manifest = JSON.parse(read("manifest.json"));
const rows: Observation[] = lines("records.jsonl").sort(
  (a, b) => a.index - b.index,
);
const original = summarizeReliability(rows);
const corrections = [];
const starts = lines("started.jsonl");
const started = new Map(starts.map((r) => [r.index, r.time]));
assert.equal(starts.length, 600);
assert.equal(rows.length, 600);
assert.equal(started.size, 600);
assert.equal(new Set(rows.map((r) => r.id + r.format + r.group)).size, 600);
assert.deepEqual(manifest.cases, orderedCases);
// Use captured prompts for historical runs. Current generators can change.
const systems = manifest.systems as typeof import("./prompt-cases").systems;
const byId = new Map(orderedCases.map((c) => [c.id, c]));
const encoding = getEncoding("o200k_base");
for (const [i, r] of rows.entries()) {
  const t = byId.get(r.id)!;
  assert.equal(r.index, i);
  assert.equal(r.time, started.get(i));
  assert.deepEqual(manifest.plan[i], {
    id: r.id,
    group: r.group,
    format: r.format,
  });
  assert.equal(t.size, r.size);
  assert.equal(t.task.title, r.task);
  assert.equal(!!t.task.button, r.button);
  assert.equal(
    r.systemEstimate,
    encoding.encode(systems[r.group][r.format], [], []).length,
  );
  assert.equal(r.visibleEstimate, encoding.encode(r.source, [], []).length);
  if (
    r.finish_reason === "stop" &&
    r.source.trim() &&
    !/^(transport|timeout|http-)/.test(r.reason)
  ) {
    const score = grade(
      r.format,
      r.source,
      t.task,
      manifest.displayScoring ?? "legacy",
    );
    // Regrade historical runs without overwriting the original, append-only ledger.
    // The only known false negative came from ASCII-only JSON element IDs.
    if (
      !r.pass &&
      r.format === "json-render" &&
      r.reason === "patch" &&
      score.pass &&
      /elements\/[\p{L}\p{N}_-]*[^\x00-\x7f]/u.test(r.source)
    ) {
      corrections.push({
        index: i,
        id: r.id,
        format: r.format,
        group: r.group,
        previous: r.reason,
        pass: score.pass,
        reason: "合法 Unicode 元素 ID 经官方渲染器复核通过",
      });
      Object.assign(r, score);
    }
    assert.deepEqual(
      score,
      { pass: r.pass, strict: r.strict, reason: r.reason },
      String(i),
    );
  } else assert.equal(r.pass, false);
}
write("audit.json", JSON.stringify({ original, corrections }, null, 2) + "\n");
const summary = summarizeReliability(rows);
const pairs = formats.map((format) => ({
  format,
  ...pair(
    rows.filter((r) => r.format === format && r.group === "native"),
    rows.filter((r) => r.format === format && r.group === "budget"),
  ),
}));
for (const entry of summary) assert.equal(entry.n, 100);
function csv(path: string, items: Record<string, unknown>[]) {
  const keys = [...new Set(items.flatMap((x) => Object.keys(x)))];
  const cell = (x: unknown) =>
    '"' + String(x ?? "").replaceAll('"', '""') + '"';
  write(
    path,
    "\uFEFF" +
      [
        keys.join(","),
        ...items.map((r) => keys.map((k) => cell(r[k])).join(",")),
      ].join("\r\n") +
      "\r\n",
  );
}
csv(
  "trials.csv",
  rows.map(({ source: _, ...r }) => ({ ...r, question: byId.get(r.id)!.user })),
);
csv(
  "summary.csv",
  summary.map(({ bySize, reasons, ...r }) => ({
    ...r,
    ...Object.fromEntries(
      bySize.map((n, i) => ["passed_" + (i + 1) + "_metrics", n]),
    ),
    reasons: JSON.stringify(reasons),
  })),
);
csv("pairs.csv", pairs);
csv(
  "cases.csv",
  orderedCases.map(({ id, task, size, user }) => ({
    id,
    title: task.title,
    size,
    button: !!task.button,
    user,
    ...Object.fromEntries(
      rows
        .filter((r) => r.id === id)
        .map((r) => [r.group + "_" + r.format, r.pass ? "pass" : r.reason]),
    ),
  })),
);
write(
  "summary.json",
  JSON.stringify({ model: manifest.model, summary, pairs }, null, 2) + "\n",
);
write(
  "failures.json",
  JSON.stringify(
    rows
      .filter((r) => !r.pass)
      .map((r) => ({ ...r, user: byId.get(r.id)!.user })),
    null,
    2,
  ) + "\n",
);
for (const group of groups)
  for (const format of formats)
    write(group + "-" + format + ".txt", manifest.systems[group][format]);
const html = readFileSync(
  new URL("./reliability.html", import.meta.url),
  "utf8",
);
const payload = JSON.stringify({
  model: manifest.model,
  summary,
  pairs,
  rows,
  corrections,
  systems: manifest.systems,
  cases: orderedCases,
}).replaceAll("<", "\\u003c");
write(
  "report.html",
  html.replace("<!-- DATA -->", () => payload),
);
console.table(
  summary.map(({ reasons, bySize, ...r }) => ({
    ...r,
    bySize: bySize.join("/"),
  })),
);
console.table(pairs);
