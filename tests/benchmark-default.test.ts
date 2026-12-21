import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { promptFor } from "@intelligent-ui/react/server";
import { unpack } from "../benchmarks/v1/archive";
import { hash, track } from "../benchmarks/v1/plan";
import { aggregate, csv, type Report } from "../benchmarks/v1/results";
import rechecks from "../benchmarks/v1/series-review.json";
import type { Raw } from "../benchmarks/openui/review";

const latest = unpack("default"),
  release = unpack("release");
const config = JSON.parse(latest.files["manifest.json"]);
const lines = (file: string): Raw[] =>
  file
    .trim()
    .split("\n")
    .map((s) => JSON.parse(s))
    .sort((a, b) => a.index - b.index);
const raw = lines(latest.files["outputs.jsonl"]);

test("Default run preserves the 66 release questions and the SDK default across 264 new attempts", () => {
  const old = JSON.parse(release.files["manifest.json"]);
  assert.equal(
    hash(latest.files["manifest.json"]),
    "fbc862b8e98613b931c536323b405ec0431df173c6a81922e28a9a621c8d762f",
  );
  assert.equal(old.systems.display, promptFor({ mode: "display" }));
  assert.deepEqual(config, {
    ...old,
    experiment: "display-default",
    systems: { display: old.systems.display },
    systemTokens: { display: 1059 },
    plan: old.plan.filter((t: Raw) => t.format === "display"),
    freeze: config.freeze,
  });
  const previous = new Set(
    lines(release.files["started.jsonl"]).map((x) => x.time),
  );
  const starts = lines(latest.files["started.jsonl"]);
  const reviews = JSON.parse(latest.files["reviews.json"]);
  const { rows } = latest.report;
  assert.equal(raw.length, 264);
  assert.equal(starts.length, 264);
  assert.equal(rows.length, 264);
  assert.equal(Object.keys(reviews).length, 260);
  for (const [i, r] of raw.entries()) {
    const { index, brief, band, format, repeat, time } = r;
    assert.equal(i, index);
    assert.deepEqual({ brief, band, format, repeat }, config.plan[i]);
    assert.deepEqual(starts[i], { index, time });
    assert.ok(!previous.has(time));
    assert.equal(r.finish_reason, "stop");
    assert.equal(r.problem, "");
    const row = rows[i];
    assert.equal(
      row.key,
      hash([latest.id, i, r.source].join("/")).slice(0, 12),
    );
    assert.equal(row.browser, !!reviews[row.key]);
    assert.equal(row.pass, row.browser && reviews[row.key].pass);
    assert.deepEqual(
      [row.input, row.output, row.cached, row.firstMs, row.totalMs],
      [
        r.prompt_tokens,
        r.completion_tokens,
        r.cached_tokens,
        r.firstMs,
        r.totalMs,
      ],
    );
  }
  const result = aggregate(rows, ["display"]);
  assert.deepEqual(result.summary, latest.report.summary);
  assert.deepEqual(result.bands, latest.report.bands);
  assert.deepEqual(
    result.summary.map((r) => [r.pass, r.stable, r.input, r.output, r.p95ms]),
    [
      [177, 41, 214176, 156605, 13150],
      [80, 20, 88028, 4305, 1702],
    ],
  );
});

test("Public CSVs keep release, renderer replay and fresh generations separate", () => {
  const typed: Report = JSON.parse(
    gunzipSync(
      readFileSync("benchmarks/archive/display-types.json.gz"),
    ).toString(),
  ).report;
  const display = (report: Report) =>
    report.rows.filter((r) => r.format === "display");
  const replay = (report: Report) =>
    display(report).map((row) => {
      if (!Object.hasOwn(rechecks, row.key)) return row;
      return { ...row, pass: true, browser: true };
    });
  const prior = display(release.report),
    fixed = replay(release.report);
  const questions = config.questions.map(
    ({ name: brief }: { name: string }) => {
      const wins = (rows: Report["rows"]) =>
        rows.filter((r) => r.brief === brief && r.pass).length;
      return {
        brief,
        group: track(brief),
        release: wins(prior),
        replay: wins(fixed),
        fresh: wins(latest.report.rows),
        uniqueOutputs: new Set(
          raw.filter((x) => x.brief === brief).map((x) => x.source),
        ).size,
      };
    },
  );
  const normalized = (s: string) =>
    s.replace(/^\uFEFF/, "").replaceAll("\r\n", "\n");
  assert.equal(
    normalized(csv(questions)),
    readFileSync("benchmarks/v1/default-questions.csv", "utf8"),
  );
  // Replays use the original billing and timing records. Browser and repair
  // details are verified separately by the two-width recovery replay.
  const expected = readFileSync("benchmarks/v1/default-summary.csv", "utf8")
    .trim()
    .split("\n");
  const columns = expected[0].split(",");
  const batches = [
    ["release", prior],
    ["replay", fixed],
    ["fresh", latest.report.rows],
    ["typed-previous", display(typed)],
    ["typed-replay", replay(typed)],
  ] as const;
  assert.equal(expected.length, 1 + batches.length * 2);
  for (const [i, [format, rows]] of batches.entries()) {
    const { summary } = aggregate(rows, ["display"]);
    for (const [j, record] of summary.entries()) {
      const values = expected[1 + i * 2 + j].slice(1, -1).split('","');
      for (const key of [
        "track",
        "format",
        "pass",
        "stable",
        "n",
        "system",
        "input",
        "output",
        "total",
        "cached",
        "meanMs",
        "p95ms",
      ] as const)
        assert.equal(
          values[columns.indexOf(key)],
          String(key === "format" ? format : record[key]),
          format + " " + key,
        );
    }
  }
});
