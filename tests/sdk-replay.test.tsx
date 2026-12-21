import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { renderToStaticMarkup } from "react-dom/server";
import { parseHTML } from "linkedom";
import {
  Display,
  DisplayParser,
  parseDisplay,
  parseDisplayWithDiagnostics,
} from "@intelligent-ui/react/display";
import {
  normalizeTree,
  standardNames,
  type VNode,
} from "@intelligent-ui/react/protocol";
import { promptFor, prepareGeneration } from "@intelligent-ui/react/server";

const archive = JSON.parse(
  gunzipSync(readFileSync("benchmarks/archive/sdk.json.gz")).toString(),
);
const cases = new Map<number, string>(
  archive.files["outputs.jsonl"]
    .trim()
    .split("\n")
    .map((line: string) => {
      const r = JSON.parse(line);
      return [r.index, r.source];
    }),
);
const render = (source: string) =>
  parseHTML(
    "<html><body>" +
      renderToStaticMarkup(
        <Display source={source} components={standardNames} />,
      ) +
      "</body></html>",
  ).document.body;
test("SDK Minimal is the default for the standard display catalog, including actual model requests", () => {
  const config = { mode: "display" as const, components: standardNames };
  const system = promptFor(config);
  assert.equal(system, promptFor({ ...config, verbosity: "minimal" }));
  for (const verbosity of ["detailed", "compact"] as const)
    assert.notEqual(promptFor({ ...config, verbosity }), system);
  assert.equal(promptFor({ mode: "display" }), system);
  assert.equal(
    promptFor(),
    promptFor({ mode: "interactive", verbosity: "detailed" }),
  );
  assert.equal(
    prepareGeneration(
      { ...config, key: "", url: "", model: "offline" },
      "Example",
      [],
      [],
      new AbortController().signal,
    ).request.messages[0].content,
    system,
  );
  assert.match(system, /Nest Col tags in Table/);
  assert.match(system, /CardHeader\(title\?:string,subtitle\?:string\)/);
  const filtered = promptFor({ ...config, components: ["Heading", "Badge"] });
  assert.doesNotMatch(
    filtered,
    /CardHeader|SelectItem|FormControl|Series|Buttons/,
  );
});
test("CardHeader keeps the original text and child hierarchy with or without explicit titles", () => {
  const newsletter = render(cases.get(22)!);
  assert.equal(
    newsletter.querySelector("h1")?.textContent,
    "The Weekly Product Brief",
  );
  assert.match(newsletter.textContent!, /one concise email/);
  const mixed =
    '<CardHeader title="Weekly"><Heading text="Weekly"/><Badge text="Live"/><Label text="Details"/></CardHeader>';
  const body = render(mixed);
  assert.equal(body.textContent, "WeeklyLiveDetails");
  assert.equal(
    render('<CardHeader title="A" subtitle="B"/>').textContent,
    "AB",
  );
  assert.deepEqual(parseDisplayWithDiagnostics(mixed).repairs, []);
  assert.equal(render(cases.get(2)!).querySelectorAll("td button").length, 0);
});
test("SDK regressions replay from the original 368 responses, with the same results after chunking", () => {
  assert.equal(cases.size, 368);
  for (const [id, codes] of [
    [31, ["nest-data"]],
    [71, ["nest-data", "nest-data"]],
    [131, ["nest-data"]],
    [264, ["nest-data"]],
    [113, ["series-values"]],
    ...[
      13, 18, 54, 73, 74, 114, 122, 153, 169, 194, 230, 249, 262, 290, 329, 357,
      365,
    ].map((i) => [i, ["enum-alias"]] as const),
  ] as const) {
    const raw = cases.get(id)!;
    const result = parseDisplayWithDiagnostics(raw);
    assert.deepEqual(result.diagnostics, [], String(id));
    assert.deepEqual(
      result.repairs.map((r) => r.code),
      codes,
      String(id),
    );
    const parser = new DisplayParser();
    for (let i = 0; i < raw.length; i += 53) {
      parser.write(raw.slice(i, i + 53));
      parser.snapshot();
    }
    assert.deepEqual(parser.finish(), result.tree);
    assert.deepEqual(parser.repairs, result.repairs);
    assert.equal(normalizeTree(result.tree).tree, result.tree);
  }
  const mixed = parseDisplayWithDiagnostics(cases.get(5)!);
  assert.ok(mixed.diagnostics.includes("single-slot"));
  assert.equal(mixed.repairs.length, 0);
});
test("adjacent data recovery requires an empty owner and one matching complete data group", () => {
  const chart = '<BarChart labels={["Mon","Tue"]}/>';
  const a = '<Series category="A" values={[8,5]}/>';
  const b = '<Series category="B" values={[0,9]}/>';
  const valid = '<BarChart labels={["Mon","Tue"]}>' + a + b + "</BarChart>";
  const source = "<Card>" + chart + a + b + "</Card>";
  // Strict parsing rejects the incomplete chart. Construct the equivalent
  // raw frame directly to test recovery before runtime validation.
  assert.throws(() => parseDisplay(source), /missing-series/);
  const original = parseDisplay("<Card>" + valid + "</Card>") as VNode[];
  const owner = original[0].children[0] as VNode;
  original[0].children = [{ ...owner, children: [] }, ...owner.children];
  const expected = parseDisplay("<Card>" + valid + "</Card>");
  assert.deepEqual(normalizeTree(original).tree, expected);
  assert.equal((original[0] as VNode).children.length, 3);
  assert.deepEqual(parseDisplayWithDiagnostics(source).tree, expected);
  for (const body of [
    chart + a + a,
    chart + a + '<Series category="B" values={[0]}/>',
    chart + '<Label text="Heading"/>' + b,
    valid + a,
    chart + '<Series category="A" values={[1,"two"]}/>',
  ]) {
    const s = "<Card>" + body + "</Card>";
    if (body.startsWith(chart)) {
      assert.throws(() => parseDisplay(s), /missing-series/);
      const result = parseDisplayWithDiagnostics(s);
      assert.ok(result.diagnostics.some((d) => d.includes("missing-series")));
      assert.deepEqual(
        (result.tree[0] as VNode).children.slice(1),
        parseDisplay(body.slice(chart.length)),
      );
    } else
      assert.deepEqual(parseDisplayWithDiagnostics(s).tree, parseDisplay(s));
    assert.deepEqual(parseDisplayWithDiagnostics(s).repairs, []);
  }
  const select = '<FormControl label="Time"><Select name="slot"/>';
  const option = '<SelectItem value="am" label="Morning"/>';
  const close = "</Select></FormControl>";
  assert.throws(() => parseDisplay(select + option + close));
  const parser = new DisplayParser().write(select + option);
  assert.equal(parser.repairs.length, 0);
  const fork = parser.fork().write(close);
  assert.deepEqual(
    fork.finish(),
    parseDisplay(select.replace("/>", ">") + option + close),
  );
  assert.equal(fork.repairs.length, 1);
  parser.write(option + close).finish();
  assert.equal(parser.repairs.length, 0);
  assert.ok(parser.diagnostics.length);
});
test("a stacked bar only borrows a single matching numeric series and preserves explicit values", () => {
  const wrap = (children: string, props = "") =>
    '<SingleStackedBarChart labels={["A","B"]} ' +
    props +
    ">" +
    children +
    "</SingleStackedBarChart>";
  const series = '<Series category="Units" values={[7,3]}/>';
  assert.deepEqual(
    parseDisplayWithDiagnostics(wrap(series)).tree,
    parseDisplay(wrap("", "values={[7,3]}")),
  );
  for (const input of [
    wrap(series + series),
    wrap(series.replace("7,3", "7")),
    wrap(series, "values={[1,2]}"),
    wrap(series, 'values="bad"'),
  ]) {
    assert.deepEqual(parseDisplayWithDiagnostics(input).repairs, []);
  }
});

test("numeric columns recover SDK #176 without touching strings or action data", () => {
  const sample = cases.get(176)!;
  const result = parseDisplayWithDiagnostics(sample);
  assert.deepEqual(result.diagnostics, []);
  assert.deepEqual(
    result.repairs.map((r) => r.code),
    ["numeric-separator"],
  );
  assert.deepEqual(result.tree, parseDisplay(sample.replace("1_820", "1820")));
  assert.throws(() => parseDisplay(sample));
  const input = '<Col type="number" label="Count" data={[-1_200, 0, 3_400]}/>';
  const parser = new DisplayParser();
  for (const c of input) parser.write(c);
  assert.deepEqual((parser.finish()[0] as VNode).props.data, [-1200, 0, 3400]);
  const quoted = '<Col label="ID" type="string" data={["1_820"]}/>';
  assert.deepEqual(
    parseDisplayWithDiagnostics(quoted).tree,
    parseDisplay(quoted),
  );
  for (const value of [
    "0_123",
    "1__2",
    "1_",
    "9_007_199_254_740_993",
    "1_2 + 3",
    "2_3,globalThis.x",
    "1_2,1.5",
  ]) {
    const r = parseDisplayWithDiagnostics(
      '<Col type="number" label="x" data={[' + value + "]}/>",
    );
    assert.ok(r.diagnostics.length);
    assert.deepEqual(r.repairs, []);
  }
  assert.ok(
    parseDisplayWithDiagnostics(input.replace('"number"', '"action"'))
      .diagnostics.length,
  );
});

test("Compact forecasts with thousands separators cannot silently drop half their values", () => {
  for (const index of [218, 353]) {
    const source = cases.get(index)!;
    const result = parseDisplayWithDiagnostics(source);
    assert.ok(result.diagnostics.includes("invalid-series-values"));
    assert.ok(!result.repairs.some((r) => r.code === "request-series"));
    assert.throws(() => parseDisplay(source), /invalid-series-values/);
  }
});
