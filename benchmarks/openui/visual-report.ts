import assert from "node:assert/strict";
import { join } from "node:path";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { SCENARIOS } from "./catalog";
import { studyLayout, type Arm } from "./variants";
import type { RenderCheck } from "./visual";
import { evidence, missing } from "./evidence";
import { getEncoding } from "js-tiktoken";
import type { Raw } from "./review";

const id = process.argv[2];
if (!id || !/^[\dTZ-]+$/.test(id)) throw Error("Provide a completed run ID");
const dir = join(process.env.IUI_REPLAY_ROOT ?? "output/openui", id);
const read = (file: string) => readFileSync(join(dir, file), "utf8");
const lines = (file: string) =>
  read(file)
    .trim()
    .split("\n")
    .filter(Boolean)
    .map((s) => JSON.parse(s));
const write = (file: string, data: string) =>
  writeFileSync(join(dir, "rendered", file), data);
const manifest = JSON.parse(read("manifest.json"));
type Observation = RenderCheck & { index: number; width: number };
const checks: { index: number; desktop: Observation; mobile: Observation }[] =
  JSON.parse(read("rendered/checks.json"));
const source: Raw[] = lines("outputs.jsonl").sort((a, b) => a.index - b.index);
const stages: (Raw & { assertions: boolean; key: string; issues: string[] })[] =
  JSON.parse(read("stages.json"));
const count = manifest.plan.length;
const { selected: formats, repeats, five, promptStudy } = studyLayout(manifest);
const single = repeats === 1;
const direct = single || five || promptStudy;
const tokenizer = getEncoding("o200k_base");
for (const f of formats)
  assert.equal(
    tokenizer.encode(manifest.systems[f], [], []).length,
    manifest.systemTokens[f],
    "Unexpected system token count " + f,
  );
const original = new Map(
  direct ? [] : lines("verdicts.jsonl").map((v) => [v.key, v] as const),
);
const decisions = new Map(
  (existsSync(join(dir, "rendered/decisions.jsonl"))
    ? lines("rendered/decisions.jsonl")
    : []
  ).map((v) => [v.key, v]),
);
const pending: unknown[] = [];
assert.equal(source.length, count);
assert.equal(checks.length, count);
assert.equal(stages.length, count);
for (const brief of SCENARIOS)
  assert.equal(brief.reqs, evidence[brief.name.split("-")[1]].length);
const rows = checks.map(({ index, desktop, mobile }, i) => {
  const r = stages[i],
    raw = source[i];
  assert.equal(index, i);
  assert.equal(raw.index, i);
  assert.equal(r.index, i);
  assert.deepEqual(manifest.plan[i], {
    brief: r.brief,
    band: r.band,
    format: r.format,
    repeat: r.repeat,
  });
  for (const width of [1100, 390])
    assert.ok(
      existsSync(join(dir, "rendered/images", i + "-" + width + ".jpg")),
    );
  assert.deepEqual(
    desktop.repairs,
    mobile.repairs,
    "不同宽度的归一化结果不一致 " + i,
  );
  const review = original.get(r.key);
  const before = direct
    ? r.assertions
    : r.assertions && review?.missed.length === 0;
  assert.deepEqual(manifest.plan[i], {
    brief: raw.brief,
    band: raw.band,
    format: raw.format,
    repeat: raw.repeat,
  });
  assert.equal(raw.time, r.time);
  for (const [check, width] of [
    [desktop, 1100],
    [mobile, 390],
  ] as const) {
    assert.equal(check.index, i);
    assert.equal(check.width, width);
  }
  const issues = [
    ...new Set(
      [desktop, mobile].flatMap((t) => [
        ...t.issues,
        ...(t.tested && !t.clicked ? ["dispatch"] : []),
      ]),
    ),
  ];
  const gaps = [
    ...new Set(
      [desktop, mobile].flatMap((t) =>
        missing(r.brief, t.content, t.controls, t.extra),
      ),
    ),
  ];
  const clean = issues.length === 0 && !r.problem;
  const needsReview = clean && (direct || !before || gaps.length > 0);
  const decision = decisions.get(r.key);
  if (needsReview && !decision)
    pending.push({
      key: r.key,
      brief: r.brief,
      requirements: SCENARIOS.find((b) => b.name === r.brief)?.prompt,
      gaps,
      desktop,
      mobile,
    });
  if (decision)
    assert.ok(
      decision.brief === r.brief &&
        typeof decision.pass === "boolean" &&
        decision.note,
    );
  const passed = clean && (decision?.pass ?? (!needsReview && before));
  return {
    index: i,
    format: r.format,
    brief: r.brief,
    band: r.band,
    repeat: r.repeat,
    strict: r.assertions,
    ...(desktop.repairs ? { repairs: desktop.repairs.length } : {}),
    before,
    clean,
    passed,
    issues: issues.join(",") || r.problem,
    reason: clean
      ? (decision?.note ?? review?.note ?? "待复核")
      : issues.join(",") || r.problem,
    reviewed: !!decision,
    flags: gaps.join(","),
    desktop: desktop.issues.join(","),
    mobile: mobile.issues.join(","),
    tested: !!desktop.tested && !!mobile.tested,
    clicked: !!desktop.clicked && !!mobile.clicked,
    firstMs: raw.firstMs,
    totalMs: raw.totalMs,
    input: raw.prompt_tokens,
    output: raw.completion_tokens,
    cached: raw.cached_tokens,
    systemTokens: manifest.systemTokens[r.format] as number,
  };
});
write("pending.json", JSON.stringify(pending, null, 2));
if (direct && process.argv.includes("--prepare")) {
  console.log("Pending browser reviews", pending.length);
  process.exit(0);
}
if (direct && !pending.length) {
  assert.equal(decisions.size, rows.filter((r) => r.clean).length);
  assert.equal(decisions.size, lines("rendered/decisions.jsonl").length);
}
assert.equal(
  pending.length,
  0,
  "请先核对 rendered/pending.json，并在 rendered/decisions.jsonl 逐条写入 key、brief、pass、note",
);
function summarize(format: Arm, band = "all") {
  const group = rows.filter(
    (x) => x.format === format && (band === "all" || x.band === band),
  );
  const counts = SCENARIOS.filter((t) => band === "all" || t.band === band).map(
    (t) => {
      const runs = group.filter((r) => r.brief === t.name);
      assert.deepEqual(
        runs.map((x) => x.repeat).sort(),
        single ? [1] : [1, 2, 3, 4],
      );
      return runs.filter((x) => x.passed).length;
    },
  );
  const n = group.length;
  const sum = (k: "input" | "output" | "cached" | "totalMs" | "firstMs") =>
    group.every((r) => r[k] != null)
      ? group.reduce((v, r) => v + (r[k] ?? 0), 0)
      : null;
  const mean = (k: "totalMs" | "firstMs") =>
    sum(k) === null ? null : Math.round(sum(k)! / n);
  const pass = group.filter((r) => r.passed).length;
  return {
    format,
    band,
    n,
    structural: group.filter((r) => r.strict).length,
    prior: group.filter((r) => r.before).length,
    clean: group.filter((r) => r.clean).length,
    pass,
    pct: +((100 * pass) / n).toFixed(1),
    gained: group.filter((x) => x.passed && !x.before).length,
    lost: group.filter((x) => !x.passed && x.before).length,
    briefs: counts.length,
    first: group.filter((x) => x.repeat === 1 && x.passed).length,
    ...(single
      ? {
          p50ms: group.map((r) => r.totalMs).sort((a, b) => a - b)[
            Math.ceil(n / 2) - 1
          ],
          meanInput:
            sum("input") === null ? null : Math.round(sum("input")! / n),
          meanOutput:
            sum("output") === null ? null : Math.round(sum("output")! / n),
        }
      : {
          any4: counts.filter((c) => c > 0).length,
          all4: counts.filter((c) => c === 4).length,
          distribution: [0, 1, 2, 3, 4]
            .map((i) => counts.filter((c) => c === i).length)
            .join("/"),
        }),
    tested: group.filter((r) => r.tested).length,
    clicked: group.filter((r) => r.clicked).length,
    input: sum("input"),
    cached: sum("cached"),
    output: sum("output"),
    meanFirstMs: mean("firstMs"),
    meanTotalMs: mean("totalMs"),
    p95ms: group.map((r) => r.totalMs).sort((a, b) => a - b)[
      Math.ceil(n * 0.95) - 1
    ],
    ...(promptStudy
      ? {
          meanInput:
            sum("input") === null ? null : Math.round(sum("input")! / n),
          meanOutput:
            sum("output") === null ? null : Math.round(sum("output")! / n),
          meanTokens:
            sum("input") === null || sum("output") === null
              ? null
              : Math.round((sum("input")! + sum("output")!) / n),
          p50ms: group.map((r) => r.totalMs).sort((a, b) => a - b)[
            Math.ceil(n / 2) - 1
          ],
          mixed: counts.filter((c) => c > 0 && c < 4).length,
          none: counts.filter((c) => !c).length,
        }
      : {}),
    systemTokens: manifest.systemTokens[format] as number,
  };
}
const summary = formats.map((f) => summarize(f));
const bands = ["b1", "b2", "b3", "b4", "b5"].flatMap((b) =>
  formats.map((f) => summarize(f, b)),
);
function csv(file: string, values: Record<string, unknown>[]) {
  const keys = Object.keys(values[0]);
  write(
    file,
    "\uFEFF" +
      [
        keys.join(","),
        ...values.map((r) =>
          keys
            .map((k) => '"' + String(r[k] ?? "").replaceAll('"', '""') + '"')
            .join(","),
        ),
      ].join("\r\n") +
      "\r\n",
  );
}
csv("summary.csv", summary);
csv("results.csv", rows);
csv("bands.csv", bands);
write(
  "summary.json",
  JSON.stringify({ id, model: manifest.model, summary, bands }, null, 2),
);
const data = JSON.stringify({
  id,
  single,
  five,
  promptStudy,
  summary,
  bands,
  rows,
  questions: manifest.questions,
  outputs: source.map((r) => r.source),
  repairs: checks.map((r) => r.desktop.repairs),
  systems: manifest.systems,
}).replaceAll("<", "\\u003c");
const html = readFileSync(
  new URL("./visual-report.html", import.meta.url),
  "utf8",
);
write(
  "index.html",
  html.replace("<!-- RESULTS -->", () => data),
);
console.table(summary);
