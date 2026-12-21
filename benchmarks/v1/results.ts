import assert from "node:assert/strict";
import { join } from "node:path";
import { writeFileSync } from "node:fs";
import { getEncoding } from "js-tiktoken";
import { allFormats, type Format } from "../openui/catalog";
import {
  buildPlan,
  groups,
  questions,
  track,
  type Group,
  type manifest,
} from "./plan";
import { browserIssues, keyOf, pair, read, trials } from "./evidence";
import { diagnostic } from "./protocol";

export type Decision = { pass: boolean; note: string };
type Manifest = ReturnType<typeof manifest>;
export type RecordV1 = {
  index: number;
  key: string;
  track: Group;
  brief: string;
  band: string;
  format: Format;
  repeat: number;
  problem: string;
  protocol: string;
  browser: boolean;
  issues: string;
  diagnostics: string;
  repairs: string;
  tested: boolean;
  clicked: boolean;
  pass: boolean;
  note: string;
  system: number;
  input: number | null;
  output: number | null;
  cached: number | null;
  firstMs: number | null;
  totalMs: number;
};
export function summarize(rows: RecordV1[]) {
  assert.ok(rows.length);
  const { format, track: group, system } = rows[0];
  assert.ok(
    rows.every(
      (r) => r.format === format && r.track === group && r.system === system,
    ),
  );
  const briefs = [...new Set(rows.map((r) => r.brief))];
  const counts = briefs.map((b) => {
    const attempts = rows.filter((r) => r.brief === b);
    assert.deepEqual(attempts.map((r) => r.repeat).sort(), [1, 2, 3, 4]);
    return attempts.filter((r) => r.pass).length;
  });
  const n = rows.length;
  const pass = rows.filter((r) => r.pass).length;
  const used = rows.filter((r) => r.input != null && r.output != null);
  const sum = (field: "input" | "output" | "cached") =>
    used.reduce((s, r) => s + (r[field] ?? 0), 0);
  const total = sum("input") + sum("output");
  const times = rows.filter((r) => r.firstMs != null).map((r) => r.firstMs!);
  const ms = rows.map((r) => r.totalMs).sort((a, b) => a - b);
  const mean = (xs: number[]) =>
    xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
  const attempted = rows.filter((r) => r.tested);
  const repaired = rows.filter((r) => r.repairs);
  return {
    track: group,
    format,
    n,
    pass,
    percent: (100 * pass) / n,
    stable: counts.filter((x) => x === 4).length,
    briefs: briefs.length,
    distribution: [0, 1, 2, 3, 4]
      .map((i) => counts.filter((n) => n === i).length)
      .join("/"),
    protocol: rows.filter((r) => !r.protocol).length,
    browser: rows.filter((r) => r.browser).length,
    reviewFailures: rows.filter((r) => r.browser && !r.pass).length,
    repairReports: repaired.length,
    passWithRepair: repaired.filter((r) => r.pass).length,
    problems: rows.filter((r) => r.problem).length,
    tested: attempted.length,
    clicked: attempted.filter((r) => r.clicked).length,
    system,
    usageCount: used.length,
    input: sum("input"),
    cached: used.every((r) => r.cached !== null) ? sum("cached") : null,
    output: sum("output"),
    total,
    meanInput: used.length ? sum("input") / used.length : null,
    meanOutput: used.length ? sum("output") / used.length : null,
    meanTotal: used.length ? total / used.length : null,
    tokensPerPass: pass && used.length === n ? total / pass : null,
    firstCount: times.length,
    meanFirstMs: mean(times),
    meanMs: mean(ms)!,
    p50ms: ms[Math.ceil(n * 0.5) - 1],
    p95ms: ms[Math.ceil(n * 0.95) - 1],
  };
}
export type Summary = ReturnType<typeof summarize>;
export function aggregate(
  rows: RecordV1[],
  formats: readonly Format[] = allFormats,
) {
  const summary: Summary[] = [];
  const bands: (Summary & { band: string })[] = [];
  for (const group of groups) {
    const selected = rows.filter((r) => r.track === group);
    if (!selected.length) continue;
    for (const f of formats) {
      const subset = selected.filter((r) => r.format === f);
      assert.equal(subset.length, group === "ui" ? 184 : 80);
      summary.push(summarize(subset));
      const keys = [...new Set(subset.map((r) => r.band))].sort();
      if (group === "everyday") keys.push("static");
      for (const band of keys)
        bands.push({
          band,
          ...summarize(
            subset.filter((r) =>
              band === "static" ? r.band !== "widgets" : r.band === band,
            ),
          ),
        });
    }
  }
  return { summary, bands };
}
export function csv(records: object[]) {
  const fields = Object.keys(records[0]);
  const quote = (v: unknown) =>
    '"' + String(v ?? "").replaceAll('"', '""') + '"';
  return (
    "\uFEFF" +
    [
      fields.join(","),
      ...records.map((r) =>
        fields.map((k) => quote(r[k as keyof typeof r])).join(","),
      ),
    ].join("\r\n") +
    "\r\n"
  );
}
export function score(dir: string, id: string, filter?: Group, only?: Format) {
  const m: Manifest = JSON.parse(read(join(dir, "manifest.json")));
  const displayOnly = ["display-types", "display-default"].includes(
    m.experiment,
  );
  const formats: readonly Format[] = displayOnly ? ["display"] : allFormats;
  if (!displayOnly) assert.equal(m.experiment, "benchmark-v1");
  assert.deepEqual(
    m.plan,
    buildPlan().filter((t) => formats.includes(t.format)),
  );
  assert.deepEqual(Object.keys(m.systems).sort(), [...formats].sort());
  assert.deepEqual(m.questions, questions);
  const encoder = getEncoding("o200k_base");
  for (const f of formats)
    assert.equal(m.systemTokens[f], encoder.encode(m.systems[f]).length);
  const original = trials(dir);
  const reviews: Record<string, Decision> = JSON.parse(
    read(join(dir, "reviews.json")),
  );
  const started = read(join(dir, "started.jsonl"))
    .trim()
    .split("\n")
    .map((l) => JSON.parse(l));
  assert.equal(started.length, m.plan.length);
  assert.equal(original.length, m.plan.length);
  const rows: RecordV1[] = [];
  for (const [i, r] of original.entries()) {
    const { brief, repeat, band, index } = r;
    assert.equal(i, index);
    assert.equal(started.find((x) => x.index === i)?.time, r.time);
    const format = m.plan[i].format;
    assert.equal(format, r.format);
    assert.deepEqual({ brief, repeat, band, format }, m.plan[i]);
    const group = track(brief);
    if ((filter && group !== filter) || (only && format !== only)) continue;
    const views = pair(dir, r);
    const key = keyOf(id, r);
    const issues = browserIssues(r, views);
    const browser = issues.length === 0;
    const decision = reviews[key];
    assert.equal(!!decision, browser, "Review eligibility changed " + key);
    if (browser)
      assert.ok(typeof decision.pass === "boolean" && decision.note.trim());
    const fixes = [
      ...new Set(
        views.flatMap((c) => [
          ...(c.repairs ?? []).map((a) => a.code + "@" + a.path.join(".")),
          ...(c.adapterFixes ?? []),
        ]),
      ),
    ];
    const tested = views.some((c) => c.tested);
    rows.push({
      index,
      key,
      brief,
      band,
      track: group,
      format,
      repeat,
      problem: r.problem,
      protocol: r.problem || diagnostic(format, r.source),
      browser,
      issues: issues.join(" / "),
      diagnostics: [...new Set(views.flatMap((c) => c.diagnostics))].join(
        " / ",
      ),
      repairs: fixes.join(" / "),
      tested,
      clicked: tested && views.every((c) => !c.tested || c.clicked),
      pass: browser && decision.pass,
      note: decision?.note ?? issues.join(" / "),
      system: m.systemTokens[format],
      input: r.prompt_tokens ?? null,
      output: r.completion_tokens ?? null,
      cached: r.cached_tokens ?? null,
      firstMs: r.firstMs,
      totalMs: r.totalMs,
    });
  }
  if (!filter)
    assert.equal(
      Object.keys(reviews).length,
      rows.filter((r) => r.browser).length,
    );
  const { summary, bands } = aggregate(rows, only ? [only] : formats);
  const result = { id, rows, summary, bands };
  const write = (f: string, s: string) =>
    writeFileSync(join(dir, "rendered", f), s);
  write("report.json", JSON.stringify(result));
  for (const g of groups) {
    if (filter && filter !== g) continue;
    for (const [name, data] of Object.entries({
      results: rows,
      summary,
      bands,
    }))
      write(g + "-" + name + ".csv", csv(data.filter((r) => r.track === g)));
  }
  return result;
}
export type Report = ReturnType<typeof score>;
