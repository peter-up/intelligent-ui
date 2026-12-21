import { catalog, standardNames } from "@intelligent-ui/react/protocol";
import { dailyPage } from "./daily-page";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";
import { getEncoding } from "js-tiktoken";
import { dailyBriefs, modes } from "./daily";
import { classify } from "./modality";
import type { Raw } from "./review";
import type { RenderCheck } from "./visual";
const id = process.argv[2];
assert.match(id ?? "", /^\d[\dTZ-]+$/);
const root = join(process.env.IUI_REPLAY_ROOT ?? "output/openui", id);
const read = (f: string) => readFileSync(join(root, f), "utf8");
const write = (f: string, s: string) =>
  writeFileSync(join(root, "rendered", f), s);
const manifest = JSON.parse(read("manifest.json"));
assert.equal(manifest.experiment, "daily-routing");
assert.equal(
  manifest.systemTokens.display,
  getEncoding("o200k_base").encode(manifest.systems.display).length,
);
assert.deepEqual(
  manifest.questions,
  dailyBriefs.map((b) => ({ ...b, jsonUser: b.prompt })),
);
const checks: { index: number; desktop: RenderCheck; mobile: RenderCheck }[] =
  JSON.parse(read("rendered/checks.json"));
const actions: { width: number; failures: Record<number, string> }[] =
  JSON.parse(read("rendered/actions.json"));
assert.deepEqual(
  actions.map((a) => a.width),
  [1100, 390],
);
const originals: Raw[] = read("outputs.jsonl")
  .trim()
  .split("\n")
  .map((x) => JSON.parse(x))
  .sort((a, b) => a.index - b.index);
const starts = new Map(
  read("started.jsonl")
    .trim()
    .split("\n")
    .map((x) => JSON.parse(x))
    .map((r) => [r.index, r.time]),
);
assert.equal(originals.length, 60);
assert.equal(starts.size, 60);
assert.equal(checks.length, 60);
// Keep the original format metric independent of the current chart checks.
if (process.argv.includes("--archived-v3") || process.argv.includes("--fixed"))
  for (const name of standardNames) catalog.get(name)!.chartData = undefined;
const rows = originals.map((r, i) => {
  assert.equal(i, r.index);
  assert.equal(i, checks[i].index);
  assert.equal(starts.get(i), r.time);
  const q = dailyBriefs.find((q) => q.name === r.brief)!;
  assert.deepEqual(manifest.plan[i], {
    brief: q.name,
    format: "display",
    repeat: r.repeat,
    band: q.band,
  });
  assert.ok(
    typeof r.prompt_tokens === "number" &&
      typeof r.completion_tokens === "number",
  );
  const predicted = r.problem ? "invalid" : classify(r.source);
  const match = predicted === q.band;
  const issues = new Set<string>();
  if (r.problem) issues.add(r.problem);
  for (const a of actions) if (a.failures[i]) issues.add(a.failures[i]);
  for (const c of [checks[i].desktop, checks[i].mobile]) {
    const rawMath = /\\(?:frac|boxed|times)\b/.test(c.content);
    if (rawMath) issues.add("The calculation exposes unrendered TeX.");
    for (const problem of c.issues)
      if (!(rawMath && problem === "raw-tag")) issues.add(problem);
    if (c.tested && !c.clicked) issues.add("Button did not respond");
  }
  return {
    index: i,
    brief: q.name,
    repeat: r.repeat,
    expected: q.band,
    predicted,
    match,
    usable: !issues.size,
    both: match && !issues.size,
    reason: [...issues].join(" / "),
    system: manifest.systemTokens.display,
    input: r.prompt_tokens,
    cached: r.cached_tokens,
    output: r.completion_tokens,
    firstMs: r.firstMs,
    totalMs: r.totalMs,
  };
});
const groups = modes.map((mode) => {
  const trials = rows.filter((r) => r.expected === mode);
  const tasks = dailyBriefs
    .filter((x) => x.band === mode)
    .map((q) => {
      const t = trials.filter((x) => x.brief === q.name);
      assert.deepEqual(
        t.map((x) => x.repeat),
        [1, 2, 3, 4],
      );
      return t;
    });
  const count = (k: "match" | "usable" | "both") =>
    trials.filter((r) => r[k]).length;
  return {
    mode,
    n: trials.length,
    markdown: trials.filter((t) => t.predicted === "markdown").length,
    ui: trials.filter((t) => t.predicted === "ui").length,
    mixed: trials.filter((t) => t.predicted === "mixed").length,
    invalid: trials.filter((t) => t.predicted === "invalid").length,
    correct: count("match"),
    usable: count("usable"),
    both: count("both"),
    stable: tasks.filter((t) => t.every((r) => r.match)).length,
    stableBoth: tasks.filter((t) => t.every((r) => r.both)).length,
  };
});
function csv(name: string, records: object[]) {
  const quote = (v: unknown) =>
    '"' + String(v ?? "").replaceAll('"', '""') + '"';
  write(
    name,
    "\uFEFF" +
      [
        Object.keys(records[0]).join(","),
        ...records.map((r) => Object.values(r).map(quote).join(",")),
      ].join("\r\n") +
      "\r\n",
  );
}
csv("summary.csv", groups);
csv("results.csv", rows);
write("summary.json", JSON.stringify({ id, groups, rows }, null, 2));
console.table(groups);
write(
  "index.html",
  dailyPage(
    { id, rows, groups },
    manifest,
    originals,
    join(root, "rendered"),
    process.argv.includes("--fixed"),
  ),
);
