import mdocReviews from "../benchmarks/v1/mdocui-review.json";
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { standardNames } from "@intelligent-ui/react/protocol";
import { promptFor } from "@intelligent-ui/react/server";
import { manifest, track, groups, buildPlan } from "../benchmarks/v1/plan";
import { unpack } from "../benchmarks/v1/archive";
import { aggregate, csv } from "../benchmarks/v1/results";
import { allFormats, convert, examples } from "../benchmarks/openui/catalog";
import { diagnostic } from "../benchmarks/v1/protocol";
import { normalizeA2Ids, parseA2 } from "../benchmarks/openui/native";
import { autoFixSpec } from "@json-render/core";

test("v1 balances both tracks, retains all 70 components and changes no task text between formats", () => {
  const m = manifest();
  assert.equal(m.systems.display, promptFor({ mode: "display" }));
  assert.deepEqual(m.names, [...standardNames]);
  assert.match(m.systems.mdocui, /natural markdown/i);
  assert.doesNotMatch(m.systems.mdocui, /\{% grid cols/);
  assert.match(m.systems.a2ui, /No hyphens/);
  assert.equal(m.plan.length, 1320);
  for (const f of allFormats) {
    const trials = m.plan.filter((t) => t.format === f);
    assert.equal(trials.filter((t) => track(t.brief) === "ui").length, 184);
    assert.equal(
      trials.filter((t) => track(t.brief) === "everyday").length,
      80,
    );
    for (const q of m.questions)
      assert.deepEqual(
        trials.filter((t) => t.brief === q.name).map((t) => t.repeat),
        [1, 2, 3, 4],
      );
    for (const sample of examples)
      assert.equal(
        diagnostic(f, f === "json-render" ? sample : convert(sample, f, true)),
        "",
      );
  }
  for (let i = 0; i < m.plan.length; i += 5) {
    const sample = m.plan.slice(i, i + 5);
    assert.equal(new Set(sample.map((t) => t.brief)).size, 1);
    assert.equal(new Set(sample.map((t) => t.format)).size, 5);
  }
  assert.equal(diagnostic("mdocui", "A **short** reply."), "");
  assert.equal(diagnostic("display", "A **short** reply."), "");
});
test("v1 native JSON repairs and A2UI ID adaptation preserve values and reject ambiguous graphs", () => {
  const native = autoFixSpec({
    root: "item",
    elements: {
      item: { type: "Card", props: { visible: true }, children: ["missing"] },
    },
  });
  assert.equal(native.spec.elements.item.visible, true);
  assert.equal(native.fixDetails.length, 2);
  assert.equal(native.fixDetails[1].lossy, true);
  const baseline = convert(examples[0], "a2ui");
  const broken = baseline
    .replaceAll('"n1"', '"with-dash"')
    .replace("Revenue Overview", "with-dash");
  assert.throws(() => parseA2(broken));
  const messages = broken.split("\n").map((s) => JSON.parse(s));
  assert.equal(normalizeA2Ids(messages), 1);
  assert.equal(normalizeA2Ids(messages), 0);
  const root = parseA2(messages.map((m) => JSON.stringify(m)).join("\n"));
  assert.equal(root.children[0].props.title, "with-dash");
  messages[1].updateComponents.components[1].id = "root";
  assert.throws(() => normalizeA2Ids(messages), /invalid-id/);
});
test("archived v1 has 1320 distinct attempts, untouched generation records and independently reproducible totals", () => {
  const { id, files, report, expected } = unpack();
  const saved = JSON.parse(files["manifest.json"]);
  assert.deepEqual(saved.plan, buildPlan());
  const raw = files["outputs.jsonl"]
    .trim()
    .split("\n")
    .map((s) => JSON.parse(s))
    .sort((a, b) => a.index - b.index);
  assert.equal(raw.length, 1320);
  assert.equal(new Set(raw.map((r) => r.index)).size, 1320);
  const reviews = JSON.parse(files["reviews.json"]);
  for (const [i, r] of report.rows.entries()) {
    assert.equal(r.index, i);
    const record = raw[i];
    assert.equal(record.format, r.format);
    assert.equal(record.brief, r.brief);
    assert.equal(record.repeat, r.repeat);
    assert.equal(
      r.key,
      createHash("sha256")
        .update([id, i, record.source].join("/"))
        .digest("hex")
        .slice(0, 12),
    );
    assert.equal(r.input, record.prompt_tokens ?? null);
    assert.equal(r.output, record.completion_tokens ?? null);
    assert.equal(r.totalMs, record.totalMs);
    assert.equal(r.pass, r.browser && reviews[r.key].pass);
  }
  const { bands, summary } = aggregate(report.rows);
  assert.deepEqual(bands, report.bands);
  assert.deepEqual(summary, report.summary);
  for (const g of groups) {
    assert.equal(
      csv(summary.filter((x) => x.track === g)),
      expected[g + "-summary.csv"],
    );
    assert.equal(
      csv(report.rows.filter((x) => x.track === g)),
      expected[g + "-results.csv"],
    );
  }
  const sha = (file: string) =>
    createHash("sha256").update(readFileSync(file)).digest("hex");
  assert.equal(
    sha("benchmarks/v1/policy.md"),
    saved.freeze["benchmarks/v1/policy.md"],
  );
});

test("mdocUI replay keeps release inputs and requires an explicit decision for each recovered screen", () => {
  const { files, report } = unpack("release");
  const plan = manifest();
  const frozen = JSON.parse(files["manifest.json"]);
  assert.equal(plan.mdocuiRenderer, "0.13.0");
  assert.equal(frozen.mdocuiRenderer, undefined);
  assert.equal(plan.systems.mdocui, frozen.systems.mdocui);
  const decisions = new Map<number, boolean>();
  for (const { indices, pass, note } of mdocReviews) {
    assert.ok(note.trim());
    for (const i of indices) {
      assert.equal(report.rows[i].format, "mdocui");
      assert.equal(report.rows[i].track, "ui");
      assert.ok(!decisions.has(i));
      decisions.set(i, pass);
    }
  }
  assert.equal(decisions.size, 81);
  const rows = report.rows
    .filter((r) => r.format === "mdocui")
    .map((r) => {
      if (!r.browser) assert.ok(decisions.has(r.index));
      return { ...r, browser: true, pass: decisions.get(r.index) ?? r.pass };
    });
  const { summary } = aggregate(rows, ["mdocui"]);
  assert.deepEqual(
    summary.map((s) => [s.track, s.n, s.pass, s.stable]),
    [
      ["ui", 184, 182, 44],
      ["everyday", 80, 80, 20],
    ],
  );
});
