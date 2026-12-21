// Paired offline comparison. Only the syntax changes. Every candidate must
// parse back to the original tree, including order, action payloads and types.
import { strict as assert } from "node:assert";
import { isDeepStrictEqual } from "node:util";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { getEncoding } from "js-tiktoken";
import {
  catalog,
  standardNames,
  type Child,
  type VNode,
} from "@intelligent-ui/react/protocol";
import {
  parseDisplay,
  parseDisplayWithDiagnostics,
} from "@intelligent-ui/react/display";

const encoder = getEncoding("o200k_base");
const tokens = (s: string) => encoder.encode(s, [], []).length;
const options = { components: standardNames };
const print = (name: string, props: VNode["props"], body = "") => {
  const attrs = Object.entries(props)
    .map(
      ([k, v]) =>
        " " +
        k +
        "=" +
        (typeof v === "string"
          ? JSON.stringify(v)
          : "{" + JSON.stringify(v) + "}"),
    )
    .join("");
  return "<" + name + attrs + (body ? ">" + body + "</" + name + ">" : "/>");
};
function alternatives(n: VNode, short: string[]): string[] {
  const { type, props: p, children } = n;
  const entry = catalog.get(type)!;
  const rule = entry.shorthand;
  const result: string[] = [];
  const text = entry.children;
  if (
    text.kind === "text" &&
    text.prop &&
    !text.recoveryOnly &&
    !children.length
  ) {
    const label = p[text.prop];
    const props = { ...p };
    delete props[text.prop];
    if (
      typeof label === "string" &&
      !/[<>{}\r\n]/.test(label) &&
      label.trim() === label
    )
      result.push(print(type, props, label));
  }
  if (
    !rule ||
    !children.length ||
    !children.every((c): c is VNode => typeof c !== "string")
  )
    return result;
  const values = children.map((c) => c.props);
  const leaf = children.every((c) => !c.children.length);
  switch (rule.kind) {
    case "table": {
      if (!leaf || !values.every((c) => Array.isArray(c.data))) break;
      const columns = values.map(({ data: _, ...c }) =>
        Object.keys(c).length === 1 ? c.label : c,
      );
      const rows = (values[0].data as unknown[]).map((_, i) =>
        values.map((c) => (c.data as unknown[])[i]),
      );
      result.push(print(type, { ...p, columns, rows }));
      break;
    }
    case "items": {
      if (!leaf || children.some((c) => c.type !== rule.item)) break;
      const items = values.map((item) => {
        if (
          rule.stringFields?.length &&
          rule.stringFields.every(
            (k) => item[k] === item[rule.stringFields![0]],
          )
        )
          return item[rule.stringFields[0]];
        if (rule.fields.every((k) => Object.hasOwn(item, k)))
          return rule.fields.map((k) => item[k]);
        return item;
      });
      result.push(print(type, { ...p, [rule.prop]: items }));
      break;
    }
    case "chart": {
      if (!leaf) break;
      const series = Object.fromEntries(
        values.map((v) => [String(v.category), v.values]),
      );
      result.push(print(type, { ...p, series }));
      break;
    }
    case "form": {
      const last = children.at(-1)!;
      const button = last.children[0];
      const submit =
        last.type === rule.group &&
        button &&
        typeof button !== "string" &&
        button.props.label;
      const body = children.map((field, i) => {
        const input = field.children[0];
        if (
          field.type !== rule.field ||
          field.children.length !== 1 ||
          typeof input === "string" ||
          !rule.inputs.includes(input.type)
        )
          return short[i];
        const inline = print(
          input.type,
          { ...field.props, ...input.props },
          input.children.map((c) => encode(c).short).join(""),
        );
        return tokens(inline) < tokens(short[i]) ? inline : short[i];
      });
      result.push(print(type, p, body.join("")));
      if (submit)
        result.push(print(type, { ...p, submit }, body.slice(0, -1).join("")));
    }
  }
  return result;
}
type Pair = { composed: string; short: string };
function encode(node: Child): Pair {
  if (typeof node === "string") return { composed: node, short: node };
  const below = node.children.map(encode);
  const composed = print(
    node.type,
    node.props,
    below.map((x) => x.composed).join(""),
  );
  const nested = below.map((x) => x.short);
  let short = print(node.type, node.props, nested.join(""));
  for (const candidate of alternatives(node, nested)) {
    if (tokens(candidate) >= tokens(short)) continue;
    try {
      if (isDeepStrictEqual(parseDisplay(candidate, false, options), [node]))
        short = candidate;
    } catch {
      /* Unsupported shapes keep the long form. */
    }
  }
  return { composed, short };
}
const data = JSON.parse(
  gunzipSync(readFileSync("benchmarks/archive/sdk.json.gz")).toString(),
);
const rows = data.files["outputs.jsonl"]
  .trim()
  .split("\n")
  .map((line: string) => {
    const r = JSON.parse(line);
    const parsed = parseDisplayWithDiagnostics(r.source, options);
    const base = { index: r.index, brief: r.brief, format: r.format };
    if (parsed.diagnostics.length)
      return { ...base, excluded: parsed.diagnostics.join(",") };
    const pairs = parsed.tree.map(encode);
    const composed = pairs.map((p) => p.composed).join("");
    let short = pairs.map((p) => p.short).join("");
    if (tokens(short) > tokens(composed)) short = composed;
    for (const source of [composed, short])
      assert.deepEqual(
        parseDisplay(source, false, options),
        parsed.tree,
        "Round-trip " + r.index,
      );
    return {
      ...base,
      composed,
      short,
      before: tokens(composed),
      after: tokens(short),
    };
  }) as {
  index: number;
  brief: string;
  format: string;
  before?: number;
  after?: number;
  excluded?: string;
}[];
assert.equal(rows.length, 368);
const summary = ["all", "sdk-minimal", "sdk-compact"].map((format) => {
  const attempts = rows.filter((r) => format === "all" || r.format === format);
  const included = attempts.filter((r) => !r.excluded);
  const sum = (key: "before" | "after") =>
    included.reduce((n, r) => n + r[key]!, 0);
  const before = sum("before"),
    after = sum("after");
  assert.ok(included.length && after < before);
  return {
    format,
    n: included.length,
    excluded: attempts.length - included.length,
    shorter: included.filter((r) => r.after! < r.before!).length,
    before,
    after,
    saved: before - after,
    percent: +((1 - after / before) * 100).toFixed(2),
  };
});
const out = "output/shorthand/";
mkdirSync(out, { recursive: true });
writeFileSync(
  out + "report.json",
  JSON.stringify(
    {
      source: data.id,
      encoding: "o200k_base",
      summary,
      rows: rows.sort((a, b) => a.index - b.index),
    },
    null,
    2,
  ),
);
console.table(summary);
