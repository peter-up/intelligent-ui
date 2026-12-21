import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";
import { formats, SCENARIOS, type Format } from "./catalog";
import type { Raw } from "./review";
import { getEncoding } from "js-tiktoken";
const run = process.argv[2];
if (!run || !/^[\dTZ-]+$/.test(run)) throw Error("Provide ID");
const path = (name: string) => join("output/openui", run, name);
const read = (name: string) => readFileSync(path(name), "utf8");
const lines = (name: string) =>
  read(name)
    .trim()
    .split("\n")
    .filter(Boolean)
    .map((s) => JSON.parse(s));
const write = (name: string, data: string) => writeFileSync(path(name), data);
const manifest = JSON.parse(read("manifest.json"));
const stages: (Omit<Raw, "source"> & {
  key: string;
  schema: boolean;
  assertions: boolean;
  count: number;
  issues: string[];
})[] = JSON.parse(read("stages.json"));
const originals: Raw[] = lines("outputs.jsonl").sort(
  (a, b) => a.index - b.index,
);
const reviews: {
  key: string;
  brief: string;
  missed: number[];
  note: string;
}[] = lines("verdicts.jsonl");
const verdicts = new Map(reviews.map((v) => [v.key, v]));
const ids = JSON.parse(read("blind.json"));
const encoder = getEncoding("o200k_base");
assert.equal(lines("started.jsonl").length, 552);
assert.equal(originals.length, 552);
assert.equal(stages.length, 552);
assert.equal(verdicts.size, reviews.length);
assert.equal(verdicts.size, stages.filter((s) => s.assertions).length);
assert.equal(new Set(stages.map((s) => s.key)).size, 552);
for (const f of formats)
  assert.equal(
    encoder.encode(manifest.systems[f], [], []).length,
    manifest.systemTokens[f],
  );
const rows = stages.map((r, index) => {
  const raw = originals[index];
  assert.equal(index, r.index);
  assert.equal(r.key, ids[index]);
  const { source, ...observed } = raw;
  const { schema, assertions, issues, count, key, ...record } = r;
  assert.deepEqual(observed, record);
  assert.equal(r.visibleEstimate, encoder.encode(source, [], []).length);
  const brief = SCENARIOS.find((b) => b.name === r.brief)!;
  const v = verdicts.get(key);
  if (assertions) {
    assert.ok(v && v.brief === r.brief && v.note.trim());
    assert.ok(
      v.missed.every((i) => Number.isInteger(i) && i >= 1 && i <= brief.reqs),
    );
  } else assert.equal(v, undefined);
  return {
    ...r,
    pass: v?.missed.length === 0,
    missed: v?.missed.join(",") ?? "",
    note: v?.note ?? "",
    issues: issues.join(","),
  };
});
const tasks = SCENARIOS.map((b) => {
  const counts = (format: Format) => {
    const cases = rows.filter((r) => r.brief === b.name && r.format === format);
    assert.deepEqual(cases.map((r) => r.repeat).sort(), [1, 2, 3, 4]);
    return cases.filter((c) => c.pass).length;
  };
  return {
    brief: b.name,
    band: b.band,
    requirements: b.reqs,
    display: counts("display"),
    mdocui: counts("mdocui"),
    "json-render": counts("json-render"),
  };
});
function totals(format: (typeof formats)[number], band = "all") {
  const batch = rows.filter(
    (r) => r.format === format && (band === "all" || r.band === band),
  );
  const briefs = tasks.filter((b) => band === "all" || b.band === band);
  const sum = (
    k:
      | "prompt_tokens"
      | "completion_tokens"
      | "cached_tokens"
      | "reasoning_tokens"
      | "visibleEstimate",
  ) =>
    batch.every((r) => r[k] != null)
      ? batch.reduce((v, r) => v + r[k]!, 0)
      : null;
  function ms(k: "firstMs" | "totalMs", q?: number) {
    const times = batch
      .map((x) => x[k])
      .filter((v) => v != null)
      .sort((a, b) => a - b);
    if (!times.length) return null;
    return q
      ? times[Math.ceil(times.length * q) - 1]
      : Math.round(times.reduce((n, x) => n + x, 0) / times.length);
  }
  const input = sum("prompt_tokens"),
    output = sum("completion_tokens");
  const passed = batch.filter((r) => r.pass).length;
  const spread = Array.from(
    { length: 5 },
    (_, i) => briefs.filter((b) => b[format] === i).length,
  );
  return {
    format,
    band,
    n: batch.length,
    schema: batch.filter((r) => r.schema).length,
    checks: batch.filter((r) => r.assertions).length,
    passed,
    successPct: +((100 * passed) / batch.length).toFixed(1),
    firstPass: batch.filter((r) => r.repeat === 1 && r.pass).length,
    briefs: briefs.length,
    all4: spread[4],
    any4: briefs.length - spread[0],
    passDistribution: spread.join("/"),
    system: manifest.systemTokens[format] as number,
    input,
    cached: sum("cached_tokens"),
    output,
    reasoning: sum("reasoning_tokens"),
    visible: sum("visibleEstimate"),
    total: input == null || output == null ? null : input + output,
    meanFirstMs: ms("firstMs"),
    meanTotalMs: ms("totalMs"),
    p50ms: ms("totalMs", 0.5),
    p95ms: ms("totalMs", 0.95),
  };
}
const summary = formats.map((f) => totals(f));
const bands = ["b1", "b2", "b3", "b4", "b5"].flatMap((b) =>
  formats.map((f) => totals(f, b)),
);
const reasons = formats.map((f) => {
  const x: Record<string, number> = {};
  for (const row of rows.filter((r) => r.format === f && !r.pass)) {
    const cause = row.issues.split(",")[0] || "semantic";
    x[cause] = (x[cause] ?? 0) + 1;
  }
  return { format: f, failures: x };
});
function csv(name: string, items: Record<string, unknown>[]) {
  const headers = [...new Set(items.flatMap((r) => Object.keys(r)))];
  const data = items.map((r) =>
    headers
      .map((k) => '"' + String(r[k] ?? "").replaceAll('"', '""') + '"')
      .join(","),
  );
  write(name, "\uFEFF" + [headers.join(","), ...data].join("\r\n") + "\r\n");
}
csv("summary.csv", summary);
csv("trials.csv", rows);
csv("by-brief.csv", tasks);
csv("bands.csv", bands);
write(
  "summary.json",
  JSON.stringify({ model: manifest.model, summary, bands, reasons }, null, 2) +
    "\n",
);
const template = readFileSync(
  new URL("./report.html", import.meta.url),
  "utf8",
);
const payload = JSON.stringify({
  summary,
  bands,
  tasks,
  rows,
  reasons,
  questions: manifest.questions,
  systems: manifest.systems,
  outputs: originals.map((r) => r.source),
}).replaceAll("<", "\\u003c");
write(
  "report.html",
  template.replace("<!-- BENCH -->", () => payload),
);
console.table(summary);
