import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { z } from "zod";
import {
  defineComponent,
  standardNames,
  standardContracts,
  standardSlots,
  standardCatalog,
  type VNode,
} from "@intelligent-ui/react/protocol";
import {
  parseDisplay,
  parseDisplayWithDiagnostics,
} from "@intelligent-ui/react/display";
import { promptFor } from "@intelligent-ui/react/server";
import {
  reference,
  promptSignature,
} from "../packages/react/src/protocol/catalog/reference";
import { priorTypes } from "./prompt-history";
import { manifest, hash } from "../benchmarks/v1/plan";
import { aggregate, type Report } from "../benchmarks/v1/results";
import { unpack } from "../benchmarks/v1/archive";
import type { Raw } from "../benchmarks/openui/review";

test("All standard signatures keep prop names, required flags, enum members and separate child slots", () => {
  const recommended = promptFor({ mode: "display", displayTemplate: "typed" });
  assert.notEqual(promptFor({ mode: "display" }), recommended);
  assert.equal(priorTypes(recommended), promptFor({ mode: "display" }));
  let props = 0,
    slots = 0,
    arrays = 0,
    refined = 0;
  for (const entry of standardContracts) {
    const { fields } = reference(entry);
    const inputs = standardCatalog[entry.name].props;
    const children = new Set(standardSlots(entry.name).map(([k]) => k));
    slots += children.size;
    assert.deepEqual(
      fields.map((f) => f.name),
      inputs.filter(([k]) => !children.has(k)).map(([k]) => k),
    );
    const line = recommended
      .split("\n")
      .find((s) => s === entry.name || s.startsWith(entry.name + "("));
    assert.ok(line);
    for (const f of fields) {
      props++;
      const spec = inputs.find(([k]) => k === f.name)![1];
      assert.equal(f.required, !!spec.req);
      const type = f.promptType ?? f.type;
      if (f.promptType) refined++;
      if (spec.enum) assert.equal(type, spec.enum.join("|"));
      if (spec.t === "array") {
        arrays++;
        assert.ok(entry.promptTypes?.[f.name]);
        assert.match(type, /\[\]$|^\[string,string\]$/);
      }
      assert.doesNotMatch(type, /\b(array|unknown)\b/);
      if (f.required || f.promptType)
        assert.ok(line.includes(promptSignature(f)), line);
    }
    const visit = (node: VNode | string) => {
      if (typeof node === "string") return;
      const owner = standardContracts.find((c) => c.name === node.type);
      for (const [key, value] of Object.entries(node.props))
        owner?.promptTypes?.[key]?.parse(value);
      node.children.forEach(visit);
    };
    parseDisplay(entry.example, false, { components: standardNames }).forEach(
      visit,
    );
  }
  assert.deepEqual(
    [standardNames.length, props, slots, arrays, refined],
    [70, 181, 29, 29, 35],
  );
  assert.match(recommended, /Col\(label:string,data:\(string\|number\)\[\],/);
  assert.match(
    recommended,
    /ImageGallery\(images:\{src:string,alt:string\}\[\]\)/,
  );
  assert.match(recommended, /Progress\(value:number\[0\.\.100\]/);
  assert.equal(
    priorTypes(recommended),
    readFileSync("benchmarks/everyday/first.txt", "utf8").trim(),
  );
});

test("Custom recommendations preserve runtime input and optionality, including nested objects", () => {
  const def = {
    name: "Readings",
    display: true,
    props: z.object({
      values: z.array(z.unknown()).optional(),
      items: z.array(
        z.object({ label: z.string(), count: z.number().optional() }),
      ),
    }),
    description: "Readings",
    example: "<Readings items={[]}/>",
  };
  assert.throws(
    () =>
      defineComponent({
        ...def,
        promptTypes: {
          // @ts-expect-error Unknown prop names must also be rejected for JS consumers.
          value: z.array(z.number()),
        },
      }),
    /Invalid prompt type/,
  );
  const c = defineComponent({
    ...def,
    promptTypes: { values: z.array(z.number()) },
  });
  try {
    for (const mode of ["interactive", "display"] as const) {
      const system = promptFor({
        mode,
        components: [c.name],
        verbosity: "detailed",
      });
      assert.match(system, /values\?:number\[\]/);
      assert.match(system, /items:\{label:string,count\?:number\}\[\]/);
    }
    const src = '<Readings values={["legacy"]} items={[]}/>';
    const parsed = parseDisplayWithDiagnostics(src, { components: [c.name] });
    assert.deepEqual(parsed.repairs, []);
    assert.deepEqual((parsed.tree[0] as VNode).props.values, ["legacy"]);
  } finally {
    c.unregister();
  }
});

test("Prompt types study preserves every planned attempt and rejects the original missing brackets", () => {
  const data = JSON.parse(
    gunzipSync(
      readFileSync("benchmarks/archive/display-types.json.gz"),
    ).toString(),
  ) as { id: string; files: Record<string, string>; report: Report };
  const original = unpack("release");
  const m = JSON.parse(data.files["manifest.json"]);
  assert.equal(
    hash(data.files["manifest.json"]),
    "212aaf7083db16cd3f59dbce106978086cc7f550bd907b05454ca36bbc65af1c",
  );
  const live = manifest(true);
  assert.deepEqual({ ...live, freeze: null }, { ...m, freeze: null });
  assert.deepEqual(m.systemTokens, { display: 1100 });
  assert.deepEqual(
    m.plan,
    JSON.parse(original.files["manifest.json"]).plan.filter(
      (t: Raw) => t.format === "display",
    ),
  );
  const lines = (s: string): Raw[] =>
    s
      .trim()
      .split("\n")
      .map((x) => JSON.parse(x))
      .sort((a, b) => a.index - b.index);
  const starts = lines(data.files["started.jsonl"]),
    replies = lines(data.files["outputs.jsonl"]);
  assert.equal(starts.length, 264);
  assert.equal(replies.length, 264);
  for (const [i, r] of replies.entries()) {
    assert.equal(r.index, i);
    assert.equal(starts[i].index, i);
    assert.equal(starts[i].time, r.time);
    assert.deepEqual(m.plan[i], {
      brief: r.brief,
      band: r.band,
      format: r.format,
      repeat: r.repeat,
    });
    const row = data.report.rows[i];
    assert.equal(row.key, hash([data.id, i, r.source].join("/")).slice(0, 12));
    assert.equal(row.input, r.prompt_tokens);
    assert.equal(row.output, r.completion_tokens);
    assert.equal(r.finish_reason, "stop");
  }
  const { summary, bands } = aggregate(data.report.rows, ["display"]);
  assert.deepEqual(summary, data.report.summary);
  assert.deepEqual(bands, data.report.bands);
  assert.deepEqual(
    summary.map((s) => [s.pass, s.stable, s.total]),
    [
      [170, 35, 376225],
      [77, 19, 95819],
    ],
  );
  const old = lines(original.files["outputs.jsonl"]);
  for (const raw of [
    old[311],
    old[754],
    replies[108],
    replies[185],
    replies[262],
  ]) {
    assert.match(raw.source, /values=\{\d+,/);
    const result = parseDisplayWithDiagnostics(raw.source, {
      components: standardNames,
    });
    assert.deepEqual(result.diagnostics, []);
    assert.deepEqual(
      result.repairs.map((r) => r.code),
      ["array-brackets"],
    );
    assert.deepEqual(
      result.tree,
      parseDisplay(raw.source.replace(/values=\{([\d, ]+)\}/, "values={[$1]}")),
    );
    assert.throws(() =>
      parseDisplay(raw.source, false, { components: standardNames }),
    );
  }
});
