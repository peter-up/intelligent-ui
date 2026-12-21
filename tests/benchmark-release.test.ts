import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { priorScores, unpack } from "../benchmarks/v1/archive";
import { aggregate, csv } from "../benchmarks/v1/results";
import { groups, manifest } from "../benchmarks/v1/plan";
import type { Raw } from "../benchmarks/openui/review";

const first = unpack("original"),
  current = unpack("release");
const m = JSON.parse(current.files["manifest.json"]);
const original = JSON.parse(first.files["manifest.json"]);
const records = (s: string) =>
  s
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line))
    .sort((a: Raw, b: Raw) => a.index - b.index);
test("Release and original use identical prompts, task order and model settings", () => {
  assert.notEqual(first.id, current.id);
  assert.deepEqual({ ...original, freeze: null }, { ...m, freeze: null });
  assert.deepEqual(
    Object.keys(m.freeze)
      .filter((k) => m.freeze[k] !== original.freeze[k])
      .sort(),
    [
      "packages/react/src/adapters/shadcn/ui/card.tsx",
      "packages/react/src/display/parse.ts",
      "packages/react/src/normalizer/rules.ts",
    ],
  );
  const live = manifest();
  assert.deepEqual(live.systems, m.systems);
  assert.deepEqual(live.plan, m.plan);
  assert.deepEqual(live.questions, m.questions);
  assert.equal(
    createHash("sha256").update(current.files["manifest.json"]).digest("hex"),
    "147553274fe843ed6c3dc4abaa188a55a6f339c676a391cdf9baa10de307918a",
  );
  assert.equal(
    m.freeze["benchmarks/v1/policy.md"],
    createHash("sha256")
      .update(readFileSync("benchmarks/v1/policy.md"))
      .digest("hex"),
  );
});
test("Release archive accounts for every new call, grade and token independently of the original batch", () => {
  const replies: Raw[] = records(current.files["outputs.jsonl"]);
  const starts = records(current.files["started.jsonl"]);
  const previous = new Set(
    records(first.files["started.jsonl"]).map((r) => r.time),
  );
  const grades = JSON.parse(current.files["reviews.json"]);
  const rows = current.report.rows;
  assert.equal(replies.length, 1320);
  assert.equal(starts.length, 1320);
  assert.equal(rows.length, 1320);
  assert.equal(new Set(rows.map((r) => r.key)).size, 1320);
  assert.equal(
    Object.keys(grades).length,
    rows.filter((r) => r.browser).length,
  );
  for (const [i, reply] of replies.entries()) {
    const { index, time, brief, band, repeat, format, source } = reply;
    assert.equal(i, index);
    assert.deepEqual(m.plan[i], { brief, band, repeat, format });
    assert.deepEqual(starts[i], { index, time });
    assert.ok(!previous.has(time));
    const row = rows[i];
    assert.equal(row.index, i);
    assert.equal(
      row.key,
      createHash("sha256")
        .update([current.id, i, source].join("/"))
        .digest("hex")
        .slice(0, 12),
    );
    assert.equal(row.pass, row.browser && grades[row.key].pass);
    assert.equal(row.system, m.systemTokens[format]);
    assert.equal(row.input, reply.prompt_tokens ?? null);
    assert.equal(row.output, reply.completion_tokens ?? null);
    assert.equal(row.cached, reply.cached_tokens ?? null);
    assert.equal(row.firstMs, reply.firstMs);
    assert.equal(row.totalMs, reply.totalMs);
  }
  const { summary, bands } = aggregate(rows);
  assert.deepEqual(summary, current.report.summary);
  assert.deepEqual(bands, current.report.bands);
  for (const group of groups) {
    for (const [name, records] of Object.entries({
      summary,
      bands,
      results: rows,
    }))
      assert.equal(
        csv(records.filter((x) => x.track === group)),
        current.expected[group + "-" + name + ".csv"],
      );
  }
});
test("Frozen replay values and new grades remain separate in the explorer", () => {
  const prior = priorScores().filter((x) => x.format === "display");
  assert.deepEqual(
    prior.map((r) => [r.original, r.fixed]),
    [
      [174, 181],
      [79, 80],
    ],
  );
  assert.ok(
    current.report.rows.every(
      (r) => r.track === "ui" || r.track === "everyday",
    ),
  );
});
