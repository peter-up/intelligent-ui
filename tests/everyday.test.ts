import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { getEncoding } from "js-tiktoken";
import {
  everydayArms,
  everydayPrompts,
  validatePlan,
} from "../benchmarks/everyday/plan";
import { everydayBriefs } from "../benchmarks/everyday/questions";
import { renderer, studyLayout } from "../benchmarks/openui/variants";
import type { Raw } from "../benchmarks/openui/review";

const { files, summary } = JSON.parse(
  gunzipSync(readFileSync("benchmarks/archive/everyday.json.gz")).toString(),
);
const m = JSON.parse(files["manifest.json"]);
test("Everyday display keeps the 70 signatures, changes only the introduction and sends the same question to both arms", () => {
  assert.equal(m.model, "gpt-6-luna");
  assert.deepEqual(m.systems, everydayPrompts());
  assert.deepEqual(m.systemTokens, { previous: 1068, first: 1059 });
  assert.deepEqual(studyLayout(m).selected, everydayArms);
  assert.deepEqual(
    m.questions,
    everydayBriefs.map((q) => ({ ...q, jsonUser: q.prompt })),
  );
  const encoder = getEncoding("o200k_base");
  for (const arm of everydayArms) {
    assert.equal(renderer(arm), "display");
    assert.equal(encoder.encode(m.systems[arm]).length, m.systemTokens[arm]);
  }
  validatePlan(m.plan, everydayArms);
  for (const q of everydayBriefs) {
    const tasks = m.plan.filter((t: Raw) => t.brief === q.name);
    assert.deepEqual(
      tasks.map((t: Raw) => t.repeat),
      [1, 1, 2, 2, 3, 3, 4, 4],
    );
    assert.equal(
      tasks.filter((t: Raw, i: number) => i % 2 === 0 && t.format === "first")
        .length,
      2,
    );
  }
  assert.throws(() => validatePlan(m.plan.slice(1), everydayArms));
});
test("Everyday metrics include failures, full API usage and four independent attempts per task", () => {
  const raw: Raw[] = files["outputs.jsonl"]
    .trim()
    .split("\n")
    .map((s: string) => JSON.parse(s))
    .sort((a: Raw, b: Raw) => a.index - b.index);
  assert.equal(raw.length, 160);
  assert.equal(new Set(raw.map((r) => r.index)).size, 160);
  assert.equal(Object.keys(JSON.parse(files["reviews.json"])).length, 160);
  for (const [i, r] of raw.entries()) {
    assert.equal(r.problem, "");
    assert.equal(r.finish_reason, "stop");
    assert.doesNotMatch(r.source, /\p{Script=Han}/u);
    assert.equal(
      summary.rows[i].total,
      r.prompt_tokens! + r.completion_tokens!,
    );
    assert.equal(summary.rows[i].ms, r.totalMs);
    assert.equal(summary.rows[i].first, r.firstMs);
    assert.equal(summary.rows[i].arm, r.format);
    assert.equal(summary.rows[i].brief, r.brief);
  }
  for (const s of summary.summary) {
    const rows = summary.rows.filter(
      (r: { arm: string; band: string }) =>
        r.arm === s.arm &&
        (s.band === "all" ||
          s.band === r.band ||
          (s.band === "static" && r.band !== "widgets")),
    );
    assert.equal(rows.length, s.n);
    assert.equal(
      rows.filter((r: { pass: boolean }) => r.pass).length,
      s.passes,
    );
    assert.equal(
      everydayBriefs.filter(
        (q) =>
          rows.filter(
            (r: { brief: string; pass: boolean }) =>
              r.brief === q.name && r.pass,
          ).length === 4,
      ).length,
      s.stable,
    );
  }
});
