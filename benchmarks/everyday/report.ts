import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { getEncoding } from "js-tiktoken";
import { everydayArms, validatePlan, type EverydayArm } from "./plan";
import { everydayBriefs, bands } from "./questions";
import { classify } from "../openui/modality";
import type { RenderCheck } from "../openui/visual";
import type { Raw } from "../openui/review";
import { everydayPage } from "./page";

type Trial = Raw & { format: EverydayArm };
type View = { index: number; desktop: RenderCheck; mobile: RenderCheck };
const id = process.argv[2];
assert.match(id ?? "", /^[0-9TZ-]+$/);
const dir = join(process.env.IUI_REPLAY_ROOT ?? "output/openui", id);
const rendered = join(dir, "rendered");
const read = (file: string) => readFileSync(join(dir, file), "utf8");
const write = (file: string, content: string) =>
  writeFileSync(join(rendered, file), content);
const json = (file: string) => JSON.parse(read(file));
const lines = (file: string) =>
  read(file)
    .trim()
    .split("\n")
    .map((s) => JSON.parse(s));
const m = json("manifest.json");
assert.equal(m.experiment, "everyday-display");
assert.deepEqual(
  m.questions,
  everydayBriefs.map((q) => ({ ...q, jsonUser: q.prompt })),
);
assert.deepEqual(Object.keys(m.systems), everydayArms);
const encoding = getEncoding("o200k_base");
for (const arm of everydayArms)
  assert.equal(m.systemTokens[arm], encoding.encode(m.systems[arm]).length);
validatePlan(m.plan, everydayArms);
const answers: Trial[] = lines("outputs.jsonl").sort(
  (a, b) => a.index - b.index,
);
const checks: View[] = json("rendered/checks.json");
const starts = lines("started.jsonl");
assert.equal(answers.length, m.plan.length);
assert.equal(starts.length, m.plan.length);
assert.equal(checks.length, m.plan.length);
const evidence = answers.map((r, i) => {
  const { index, brief, band, format, repeat, time } = r;
  assert.equal(index, i);
  assert.equal(starts.find((s) => s.index === i)?.time, time);
  assert.deepEqual({ brief, band, format, repeat }, m.plan[i]);
  const { desktop, mobile } = checks[i];
  assert.equal(checks[i].index, i);
  const failures = [
    ...new Set(
      [r.problem, ...desktop.issues, ...mobile.issues].filter(Boolean),
    ),
  ];
  if (/\p{Script=Han}/u.test(r.source)) failures.push("language");
  const key = createHash("sha256")
    .update(id + "/" + i + "/" + r.source)
    .digest("hex")
    .slice(0, 12);
  const view = (c: RenderCheck) =>
    [c.digest ?? c.content, c.numbered ? "ordered list" : "", ...c.controls]
      .filter(Boolean)
      .join("\n");
  const d = view(desktop),
    p = view(mobile);
  return {
    key,
    brief,
    desktop: d,
    ...(p !== d ? { mobile: p } : {}),
    failures,
  };
});
assert.equal(new Set(evidence.map((e) => e.key)).size, answers.length);
const blind = everydayBriefs.map((q) => ({
  question: q.prompt,
  rubric: q.rubric,
  brief: q.name,
  replies: evidence
    .filter((e) => e.brief === q.name)
    .sort((a, b) => a.key.localeCompare(b.key)),
}));
write("review.json", JSON.stringify(blind, null, 2));
if (!existsSync(join(dir, "reviews.json"))) {
  console.log("Review", join(rendered, "review.json"));
  process.exit(0);
}
const reviews: Record<string, string> = json("reviews.json");
assert.deepEqual(
  Object.keys(reviews).sort(),
  evidence.map((e) => e.key).sort(),
);
const rows = answers.map((r, index) => {
  const { key, failures } = evidence[index];
  const review = reviews[key];
  assert.ok(review?.trim());
  const pass = !failures.length && review === "pass";
  const { desktop, mobile } = checks[index];
  assert.deepEqual(desktop.repairs, mobile.repairs);
  assert.ok(
    typeof r.prompt_tokens === "number" &&
      typeof r.completion_tokens === "number" &&
      r.firstMs !== null,
    "Missing usage",
  );
  return {
    index,
    key,
    brief: r.brief,
    band: r.band,
    repeat: r.repeat,
    arm: r.format,
    pass,
    browser: !failures.length,
    reason: [...failures, ...(review === "pass" ? [] : [review])].join(" / "),
    format: classify(r.source),
    repairs: (desktop.repairs ?? []).map((x) => x.code).join(" "),
    system: m.systemTokens[r.format] as number,
    input: r.prompt_tokens,
    cached: r.cached_tokens ?? 0,
    output: r.completion_tokens,
    total: r.prompt_tokens + r.completion_tokens,
    first: r.firstMs,
    ms: r.totalMs,
  };
});
const summary = ["all", "static", ...bands].flatMap((band) =>
  everydayArms.map((arm) => {
    const group = rows.filter(
      (r) =>
        r.arm === arm &&
        (band === "all" ||
          (band === "static" && r.band !== "widgets") ||
          r.band === band),
    );
    const n = group.length;
    const briefs = [...new Set(group.map((r) => r.brief))];
    assert.equal(n, briefs.length * 4);
    const scores = briefs.map(
      (b) => group.filter((r) => r.brief === b && r.pass).length,
    );
    const sum = (
      field: "input" | "output" | "cached" | "first" | "ms" | "total",
    ) => group.reduce((s, r) => s + r[field], 0);
    const pct = (p: number) =>
      group.map((r) => r.ms).sort((x, y) => x - y)[Math.ceil(n * p) - 1];
    const passes = group.filter((r) => r.pass).length;
    return {
      band,
      arm,
      n,
      browser: group.filter((r) => r.browser).length,
      passes,
      rate: (100 * passes) / n,
      briefs: briefs.length,
      stable: scores.filter((s) => s === 4).length,
      distribution: [0, 1, 2, 3, 4]
        .map((i) => scores.filter((s) => s === i).length)
        .join("/"),
      markdown: group.filter((r) => r.format === "markdown").length,
      mixed: group.filter((r) => r.format === "mixed").length,
      ui: group.filter((r) => r.format === "ui").length,
      invalid: group.filter((r) => r.format === "invalid").length,
      recovered: group.filter((r) => r.repairs).length,
      system: group[0].system,
      input: sum("input") / n,
      output: sum("output") / n,
      total: sum("total") / n,
      cached: sum("cached") / n,
      first: sum("first") / n,
      ms: sum("ms") / n,
      p50: pct(0.5),
      p95: pct(0.95),
    };
  }),
);
const csv = (name: string, entries: object[]) =>
  write(
    name,
    "\uFEFF" +
      [
        Object.keys(entries[0]).join(","),
        ...entries.map((row) =>
          Object.values(row)
            .map((v) => '"' + String(v).replaceAll('"', '""') + '"')
            .join(","),
        ),
      ].join("\r\n") +
      "\r\n",
  );
csv("summary.csv", summary);
csv("results.csv", rows);
const report = { id, rows, summary };
write("summary.json", JSON.stringify(report, null, 2));
write("index.html", everydayPage(report, m, answers, rendered));
console.table(summary.filter((s) => s.band === "all" || s.band === "static"));
export type EverydayReport = typeof report;
