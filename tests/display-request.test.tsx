import { createUISession, type UIResult } from "@intelligent-ui/react/runtime";
import { createUIResponse } from "@intelligent-ui/react/server";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { renderToStaticMarkup } from "react-dom/server";
import {
  DisplayParser,
  parseDisplay,
  parseDisplayWithDiagnostics as parse,
} from "@intelligent-ui/react/display";
import { standardNames, type VNode } from "@intelligent-ui/react/protocol";
import { Prose } from "../packages/react/src/renderer/Prose";

const chart = '<BarChart labels={["Jan","Feb"]} yLabel="Revenue"/>';
const request = "Plot revenue: Jan 0, Feb -4.25.";
test("Chart recovery copies complete ordered literals once, only on finalization", () => {
  const parser = new DisplayParser({ components: standardNames, request });
  for (const c of chart) parser.write(c).snapshot();
  assert.equal(parser.repairs.length, 0);
  const completed = parser.fork();
  const result = completed.finish() as VNode[];
  assert.deepEqual((result[0].children[0] as VNode).props, {
    category: "Revenue",
    values: [0, -4.25],
  });
  assert.deepEqual(completed.finish(), result);
  assert.deepEqual(
    completed.repairs.map((r) => r.code),
    ["request-series"],
  );
  assert.equal(parser.write(chart).finish().length, 2);
  assert.deepEqual(parser.repairs, []);
  assert.throws(
    () => parseDisplay(chart, false, { request }),
    /missing-series/,
  );
  assert.equal(
    parse(chart, { components: ["BarChart"], request }).repairs.length,
    0,
  );
  const valid = chart.replace("/>", " values={[7,8]}/>");
  assert.deepEqual(parse(valid, { request }), parse(valid));
});
test("No chart guesses on ambiguous, transformed, missing, partial or conflicting input", () => {
  for (const request of [
    "Plot Jan 3",
    "Chart Jan 3, Feb 4, Mar 5",
    "Plot Feb 2, Jan 4",
    "Plot Jan 12, Feb 15%",
    "Plot the growth rate for Jan 4, Feb 6",
    "Plot Jan 7, Feb 8. Previously Jan 9, Feb 10",
    "Plot Jan 1, Feb 2.5e3",
    "Plot Jan 9, Feb 9007199254740993",
    "Plot Jan 1, Feb 2.5, Feb 3",
    "Show a chart without data",
    "Jan 9, Feb 5",
  ]) {
    const r = parse(chart, { request });
    assert.deepEqual(r.repairs, [], request);
    assert.ok(r.diagnostics.length, request);
  }
  for (const source of [
    chart.replace("/>", '><Series category="Value" values={[2]}/></BarChart>'),
    chart.replace(
      "/>",
      '><Series category="Value" values={[2,3,4]}/></BarChart>',
    ),
    chart.replace(
      "/>",
      '><Series category="Value" values={[null,1]}/></BarChart>',
    ),
    '<PieChart labels={["A"]} values={[1,2]}/>',
    "<RadialChart labels={[]} values={[]}/>",
    '<ScatterChart><ScatterSeries name="Series"/></ScatterChart>',
    '<SingleStackedBarChart labels={["Q"]} values={["bad"]}/>',
  ]) {
    assert.throws(() => parseDisplay(source));
    const r = parse(source + '<Heading text="After"/>', { request });
    assert.equal(r.repairs.length, 0);
    assert.ok(r.diagnostics.length);
    assert.equal((r.tree.at(-1) as VNode).type, "Heading");
  }
});
test("Only opt-in requests produce local controls, never submission handlers", () => {
  const poll = "## Favorite?\n\n- 🍵 Tea\n- Coffee\n\nPick one.";
  const request = "Run a poll to choose one of tea or coffee.";
  const output = parse(poll, { request });
  assert.deepEqual(
    (output.tree as VNode[]).map((n) => n.type),
    ["markdown", "RadioGroup", "markdown"],
  );
  const group = output.tree[1] as VNode;
  assert.deepEqual(group.events, {});
  assert.deepEqual(
    (group.children as VNode[]).map((n) => n.props.label),
    ["🍵 Tea", "Coffee"],
  );
  assert.deepEqual(parse(poll, { request, strict: true }), parse(poll));
  assert.deepEqual(
    parse(poll, { request, components: ["RadioGroup"] }),
    parse(poll),
  );
  for (const q of [
    "Describe drinks",
    "A printable tea and coffee poll",
    "A multi-select poll with tea and coffee",
    "Do not create a poll for tea or coffee",
    "Poll for tea or juice",
  ])
    assert.deepEqual(parse(poll, { request: q }), parse(poll));
  const list = "- [x] Bread\n- [ ] Milk";
  const opts = { request: "Make a checklist I can tick off." };
  const checks = parse(list, opts).tree[0] as VNode;
  assert.equal(checks.type, "CheckBoxGroup");
  assert.deepEqual(
    (checks.children as VNode[]).map((n) => n.props.defaultChecked),
    [true, false],
  );
  for (const s of [
    "```md\n" + list + "\n```",
    list + "\n- [ ] Milk",
    list + "\n- Plain",
    list + "\n\n" + '<Button label="Buy"/>',
    "- [ ] [Milk](https://example.org)",
  ])
    assert.deepEqual(parse(s, opts), parse(s));
});
test("All sixty archived replies keep their original source and only ten need contextual repairs", () => {
  const { files } = JSON.parse(
    gunzipSync(readFileSync("benchmarks/archive/daily.json.gz")).toString(),
  );
  const questions = JSON.parse(files["manifest.json"]).questions;
  const repaired: number[] = [];
  for (const row of files["outputs.jsonl"].trim().split("\n").map(JSON.parse)) {
    const request = questions.find(
      (q: { name: string }) => q.name === row.brief,
    ).prompt;
    const result = parse(row.source, { request, components: standardNames });
    assert.deepEqual(result.diagnostics, [], row.brief);
    if (result.repairs.length) repaired.push(row.index);
    else assert.deepEqual(result.tree, parse(row.source).tree);
  }
  assert.deepEqual(
    repaired.sort((a, b) => a - b),
    [5, 13, 22, 25, 32, 39, 47, 55, 56, 59],
  );
});
test("KaTeX renders assistant delimiters and block math without converting code or prices", () => {
  const render = (s: string) => renderToStaticMarkup(<Prose>{s}</Prose>);
  const formula = String.raw`\(x^2\) and \(\frac{1}{2}\)`;
  assert.match(render(formula), /<mfrac>/);
  assert.match(render("\\[\n\\frac{1}{2}\n\\]"), /display="block"/);
  assert.match(render("$$\n\\frac{1}{2}\n$$"), /<mfrac>/);
  assert.doesNotMatch(
    render("`" + formula + "`\n\n```tex\n" + formula + "\n```"),
    /<math/,
  );
  assert.doesNotMatch(
    render("Prices are $4 and $5. <script>test</script>"),
    /<math|<script/,
  );
  assert.doesNotMatch(
    render("\\(\\href{javascript:bad}{X}\\)"),
    /<a |href="javascript/,
  );
  assert.match(
    render("**Test** [Safe](https://example.org)"),
    /<strong>Test<\/strong>.*href="https:/,
  );
});

test("Stream recovery waits for completion and respects both component allowlists", async () => {
  const source = "- [ ] Tea\n- [x] Milk";
  async function run(client: string[], server: string[]) {
    const frames: UIResult[] = [];
    const answer = await new Promise<UIResult>((resolve) => {
      createUISession(
        {
          mode: "display",
          request: "Give me a checklist I can tick off.",
          components: client,
          connect: async () =>
            createUIResponse([source.slice(0, 9), source.slice(9)], {
              mode: "display",
              components: server,
              intervalMs: 0,
            }),
          onFinish: resolve,
        },
        (r) => frames.push(r),
      );
    });
    assert.equal(answer.source, source);
    assert.ok(frames.some((r) => r.frame && r.source !== source));
    for (const r of frames.filter((r) => r.source !== source))
      assert.ok(!r.repairs?.length);
    assert.equal(answer.error, "");
    return answer;
  }
  const all = ["CheckBoxGroup", "CheckBoxItem"];
  const completed = await run(all, all);
  assert.equal((completed.frame!.tree[0] as VNode).type, "CheckBoxGroup");
  assert.deepEqual(
    completed.repairs?.map((r) => r.code),
    ["request-options"],
  );
  for (const result of [
    await run(all, []),
    await run(["CheckBoxGroup"], all),
  ]) {
    assert.deepEqual(result.repairs, []);
    assert.equal((result.frame!.tree[0] as VNode).type, "markdown");
  }
});

test("An unfinished chart waits for a complete series before rendering", () => {
  const p = new DisplayParser();
  p.write('<BarChart labels={["Jan","Feb"]}>');
  assert.equal((p.snapshot()[0] as VNode).type, "#loading");
  p.write('<Series category="Units" values={[0,4]}/></BarChart>');
  assert.equal((p.snapshot()[0] as VNode).type, "BarChart");
  assert.deepEqual(p.diagnostics, []);
});
