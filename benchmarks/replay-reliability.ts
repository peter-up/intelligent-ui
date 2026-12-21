import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { renderCases } from "../tests/replay-browser";
import { grade } from "./prompt-grading";
import { orderedCases } from "./reliability-cases";
import { summarizeReliability, type Observation } from "./reliability-summary";
import { formats } from "./comparison";
import { groups, systems } from "./prompt-cases";
import { checkContents } from "../scripts/release-files";
import { getEncoding } from "js-tiktoken";

const id = process.argv[2];
if (!id || !/^[\dTZ-]+$/.test(id)) throw Error("Provide a completed run ID");
const dir = join("output", "reliability", id);
const read = (name: string) => readFileSync(join(dir, name), "utf8");
const manifest = JSON.parse(read("manifest.json"));
const cases = new Map(orderedCases.map((c) => [c.id, c]));
assert.deepEqual(manifest.cases, orderedCases);
const rows: Observation[] = read("records.jsonl")
  .trim()
  .split("\n")
  .map((s) => JSON.parse(s))
  .sort((a, b) => a.index - b.index);
assert.equal(rows.length, 600);
assert.equal(new Set(rows.map((r) => r.id + r.group + r.format)).size, 600);
const started = new Map(
  read("started.jsonl")
    .trim()
    .split("\n")
    .map((s) => {
      const r = JSON.parse(s);
      return [r.index, r.time] as const;
    }),
);
assert.equal(started.size, 600);
const enc = getEncoding("o200k_base");
const count = (s: string) => enc.encode(s, [], []).length;
const baseline: Observation[] = [],
  after: Observation[] = [];
const audit = [];
for (const [index, r] of rows.entries()) {
  const task = cases.get(r.id)!.task;
  assert.equal(r.index, index);
  assert.equal(r.time, started.get(index));
  assert.deepEqual(manifest.plan[index], {
    id: r.id,
    format: r.format,
    group: r.group,
  });
  assert.equal(count(manifest.systems[r.group][r.format]), r.systemEstimate);
  assert.equal(count(r.source), r.visibleEstimate);
  if (
    r.finish_reason !== "stop" ||
    !r.source.trim() ||
    /^(timeout|transport|http-)/.test(r.reason)
  ) {
    assert.ok(!r.pass);
    baseline.push(r);
    after.push(r);
    continue;
  }
  // Compare against the historical scorer, including the published Unicode correction.
  const old = grade(r.format, r.source, task, "legacy");
  if (!manifest.displayScoring) {
    if (
      !r.pass &&
      r.reason === "patch" &&
      r.format === "json-render" &&
      old.pass
    ) {
      audit.push({ id: r.id, reason: "Unicode element ID" });
    } else
      assert.deepEqual(
        old,
        { pass: r.pass, reason: r.reason, strict: r.strict },
        r.id,
      );
  }
  baseline.push(manifest.displayScoring ? r : { ...r, ...old });
  after.push({ ...r, ...grade(r.format, r.source, task) });
}
const toCase = (r: Observation) => ({
  id: r.id,
  group: r.group,
  source: r.source,
  task: cases.get(r.id)!.task,
});
const display = after.filter((r) => r.format === "display");
const browser = await chromium.launch();
const observed = await renderCases(browser, display.map(toCase)).finally(() =>
  browser.close(),
);
const mismatches = display.flatMap((r, i) =>
  r.pass !== observed[i].pass
    ? [{ id: r.id, group: r.group, score: r.pass, dom: observed[i] }]
    : [],
);
const out = join(dir, "replay");
mkdirSync(out, { recursive: true });
const save = (file: string, data: unknown) =>
  writeFileSync(join(out, file), JSON.stringify(data, null, 2) + "\n");
save(
  "browser.json",
  observed.map((o, i) => ({ ...o, group: display[i].group })),
);
save("differences.json", mismatches);
const before = summarizeReliability(baseline),
  now = summarizeReliability(after);
const summary = now.map((r, i) => {
  const filter = (x: Observation) =>
    x.group === r.group && x.format === r.format;
  const improved = after.filter(
    (x) => filter(x) && x.pass && !baseline[x.index].pass,
  ).length;
  const regressed = after.filter(
    (x) => filter(x) && !x.pass && baseline[x.index].pass,
  ).length;
  const dom = observed.filter((_, j) => filter(display[j]));
  return {
    group: r.group,
    format: r.format,
    before: before[i].passed,
    after: r.passed,
    improved,
    regressed,
    remaining: r.n - r.passed,
    ...(dom.length
      ? {
          domPassed: dom.filter((x) => x.pass).length,
          clicked: dom.filter((x) => x.clicked).length,
        }
      : {}),
    promptChanged:
      systems[r.group][r.format] !== manifest.systems[r.group][r.format],
  };
});
const recovered = display
  .filter((r, i) => r.pass && observed[i].pass && !baseline[r.index].pass)
  .map(toCase);
const fixtures = JSON.stringify(recovered, null, 2) + "\n";
checkContents("fixtures/display-recovered.json", Buffer.from(fixtures));
writeFileSync(join(out, "display-recovered.json"), fixtures);
save(
  "remaining.json",
  after
    .filter((r) => !r.pass)
    .map((r) => ({ ...toCase(r), format: r.format, reason: r.reason })),
);
save("summary.json", { id, summary, audit, mismatches });
save(
  "scores.json",
  after.map((r) => ({
    index: r.index,
    id: r.id,
    group: r.group,
    format: r.format,
    previous: baseline[r.index].pass,
    current: r.pass,
    reason: r.reason,
  })),
);
for (const group of groups)
  for (const format of formats)
    if (systems[group][format] !== manifest.systems[group][format])
      writeFileSync(
        join(out, group + "-" + format + "-current.txt"),
        systems[group][format],
      );
console.table(summary);
console.log(
  "Rendered and clicked in Chromium:",
  display.length,
  "outputs checked.",
  mismatches.length,
  "differences.",
);
// A readable, bold title may still violate the structural contract (missing
// title prop). Keep that distinction in the report. Never accept a card
// whose visible content or action failed the independent browser check.
if (
  summary.some((r) => r.regressed) ||
  mismatches.some((m) => m.score && !m.dom.pass)
)
  process.exitCode = 1;
