import assert from "node:assert/strict";
import test from "node:test";
import {
  DisplayParser,
  parseDisplay,
  parseDisplayWithDiagnostics as parse,
} from "@intelligent-ui/react/display";
import type { VNode } from "@intelligent-ui/react/protocol";

const chart = '<BarChart labels={["Jan","Feb"]}>';
const series = (values: string, category = "Units") =>
  '<Series category="' + category + '" values={' + values + "}/>";
const response = (values: string) =>
  chart + "\n" + series(values) + "\n</BarChart>";
const empty = chart.replace(">", "/>");
const valid = series("[4,5]");
const alternate = series("[-2,8]", "Returns");

test("Display recovers only complete, exact decimal vectors under a parent with aligned labels", () => {
  const raw = response("-2.5, 0");
  const expected = parseDisplay(response("[-2.5, 0]"));
  assert.throws(() => parseDisplay(raw));
  const result = parse(raw);
  assert.deepEqual(result.tree, expected);
  assert.deepEqual(result.diagnostics, []);
  assert.deepEqual(result.repairs, [
    {
      component: "Series",
      field: "values",
      code: "array-brackets",
      path: [0, 0],
      line: 2,
      column: 1,
      before: "-2.5, 0",
      after: "[-2.5,0]",
    },
  ]);
  const parser = new DisplayParser();
  for (const char of raw) parser.write(char).snapshot();
  assert.deepEqual(parser.finish(), expected);
  assert.deepEqual(parser.repairs, result.repairs);
  for (const token of [
    "1",
    "1,",
    "1,,2",
    "1,2,3",
    "1,234",
    "00, 2",
    "1, 1+2",
    "1, fn()",
    "1, NaN",
    "null,2",
    "true,2",
    "1,1e5",
    "[1],2",
    "1, 0.10000000000000001",
    "1, 9007199254740993",
    '"0", 2',
  ]) {
    const bad = parse(response(token));
    assert.ok(bad.diagnostics.length, token);
    assert.deepEqual(bad.repairs, [], token);
  }
  for (const raw of [
    series("1, 2"),
    '<Button label="Go" action={1, 2}/>',
    '<Slider name="x" min={0} max={10} variant="continuous" value={1, 2}/>',
    chart + series("1, 2") + series("[2]", "Other") + "</BarChart>",
  ]) {
    const bad = parse(raw);
    assert.ok(bad.diagnostics.length);
    assert.deepEqual(bad.repairs, []);
  }
  const restricted = parse(raw, { components: ["BarChart"] });
  assert.ok(restricted.diagnostics.length);
  assert.deepEqual(restricted.repairs, []);
  for (const src of [
    response("[1, 2]"),
    "```jsx\n" + raw + "\n```",
    "`" + series("1, 2") + "`",
  ]) {
    assert.deepEqual(parse(src), {
      tree: parseDisplay(src),
      repairs: [],
      diagnostics: [],
    });
  }
});

test("Root data uses the existing adjacency checks and commits only after the complete group", () => {
  const parser = new DisplayParser();
  parser.write(empty + valid);
  assert.equal((parser.snapshot()[0] as VNode).type, "#loading");
  assert.equal(parser.snapshot().length, 1);
  assert.equal(parser.repairs.length, 0);
  const fork = parser.fork();
  const complete = parser.write(alternate).finish();
  assert.deepEqual(
    complete,
    parseDisplay(chart + valid + alternate + "</BarChart>"),
  );
  assert.deepEqual(
    parser.repairs.map((r) => r.code),
    ["nest-data"],
  );
  assert.deepEqual(parser.finish(), complete);
  assert.equal(parser.repairs.length, 1);
  fork.write(valid).finish();
  assert.deepEqual(fork.repairs, []);
  assert.ok(fork.diagnostics.length);
  assert.throws(() => parseDisplay(empty + valid));
  for (const invalid of [
    empty + valid + valid,
    empty + series("[1]"),
    empty + "\nDetails\n" + valid,
    empty + '<Badge text="Next"/>' + valid,
    empty + series("[1,null]"),
    empty + series("1, 2"),
  ]) {
    const r = parse(invalid);
    assert.ok(r.diagnostics.length);
    assert.deepEqual(r.repairs, []);
  }
  const standalone = chart + valid + "</BarChart>" + alternate;
  assert.deepEqual(parse(standalone), {
    tree: parseDisplay(standalone),
    diagnostics: [],
    repairs: [],
  });
});
