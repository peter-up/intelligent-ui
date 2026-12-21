import test from "node:test";
import assert from "node:assert/strict";
import {
  SCENARIOS,
  examples,
  convert,
  allFormats,
  preflight,
  systems,
} from "../benchmarks/openui/catalog";
import { judgeStructure } from "../benchmarks/openui/score";
test("上游题库与 70 个组件一致，两份示例五种格式均可判分", () => {
  preflight();
  for (const brief of SCENARIOS)
    assert.equal(brief.reqs, brief.prompt.split("\n").length - 2);
  for (const f of allFormats)
    for (const sample of examples) {
      const source = f === "json-render" ? sample : convert(sample, f);
      assert.ok(systems[f].includes(source));
      const result = judgeStructure(SCENARIOS[0], f, source);
      assert.ok(result.assertions, result.issues.join(","));
    }
});
test("分开判定无效结构、覆盖下限、行动入口和表格行数", () => {
  const run = (s: string, i = 0) => judgeStructure(SCENARIOS[i], "display", s);
  assert.ok(!run('<Card><Heading level="bad" text="x"/></Card>').schema);
  const one = run('<Heading text="hello"/>');
  assert.ok(one.schema && !one.assertions);
  assert.ok(
    run(
      '<Card><Heading text="hello"/><TextContent text="hi"/></Card>',
      1,
    ).issues.includes("missing-control"),
  );
  assert.ok(
    run(
      '<Table><Col label="A" data={[1,2]}/><Col label="B" data={[1]}/></Table>',
    ).issues.includes("table-columns"),
  );
  const raw = '{"op":"add","path":"/elements/__proto__","value":{}}';
  assert.equal(judgeStructure(SCENARIOS[1], "json-render", raw).schema, false);
});

test("OpenUI 和 A2UI 分别验证组件参数和 ID，不能借用其他协议", () => {
  const o = convert(examples[0], "openui");
  const a = convert(examples[0], "a2ui");
  const run = (src: string, f: "a2ui" | "openui") =>
    judgeStructure(SCENARIOS[0], f, src);
  assert.equal(run(a, "openui").schema, false);
  assert.equal(run(o, "a2ui").schema, false);
  assert.equal(run(a.replaceAll('"n1"', '"invalid-id"'), "a2ui").schema, false);
  assert.equal(
    run(o.replace("CardHeader(", "MissingCardHeader("), "openui").schema,
    false,
  );
});
