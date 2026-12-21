import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { parseHTML } from "linkedom";
import { z } from "zod";
import {
  Display,
  defineAction,
  defineComponent,
  parseDisplay,
} from "@intelligent-ui/react/display";
import { promptFor } from "@intelligent-ui/react/server";
import { grade } from "../benchmarks/prompt-grading";
import { engine, find } from "./helpers";
import { compile } from "../packages/react/src/compiler";
import { Renderer } from "@intelligent-ui/react";
import { formatValue } from "../packages/react/src/renderer/format-value";
import { recovered } from "./recovered";
import { orderedCases } from "../benchmarks/reliability-cases";

for (const { source, id, task } of recovered) {
  test("历史失败复现与 React 回归 " + id, () => {
    assert.deepEqual(task, orderedCases.find((c) => c.id === id)?.task);
    assert.equal(grade("display", source, task, "legacy").pass, false);
    assert.equal(grade("display", source, task).pass, true);
  });
}
test("币种、数值符号、百分比、普通单位与已格式化字符串", () => {
  const pairs: [string | number, string, string][] = [
    [0, "￥", "￥0"],
    ["1,000.50", "$", "$1,000.50"],
    [-12, "€", "-€12"],
    ["−4", "¥", "−¥4"],
    ["+20", "£", "+£20"],
    ["¥30", "¥", "¥30"],
    ["78¥", "¥", "¥78"],
    [17, "HK$", "HK$17"],
    ["12.50", " kg", "12.50 kg"],
    [24, "%", "24%"],
    ["-7", "°C", "-7°C"],
    [0, "小时", "0小时"],
  ];
  for (const [value, unit, expected] of pairs)
    assert.equal(formatValue(value, unit), expected);
  assert.equal(formatValue(undefined, "¥"), "");
  const html = renderToStaticMarkup(
    <Display
      source={'<metric unit="$" value={-5}/><stat unit="¥" value={12}/>'}
    />,
  );
  assert.match(html, />-\$5</);
  assert.match(html, />¥12</);
});
test("按钮标题顺序、禁用与结构化参数保密", () => {
  const source =
    '<button action="go" label="名称" value="标识">正文</button><button action="go" label="名称" value="标识"/><button action="go" value={0}/><button action="go" value="   "/><button action="unknown" value="不可用"/><button action="go" params={{id:9876}}/>';
  const html = renderToStaticMarkup(
    <Display source={source} actions={{ go: () => {} }} />,
  );
  const buttons = Array.from(
    parseHTML(html).document.querySelectorAll("button"),
  );
  assert.deepEqual(
    buttons.map((b) => b.textContent?.trim()),
    ["正文", "名称", "0", "", "不可用", ""],
  );
  assert.deepEqual(
    buttons.map((b) => b.hasAttribute("disabled")),
    [false, false, false, true, true, true],
  );
  assert.doesNotMatch(html, /9876/);
});
test("交互模式复用同一套展示规则，不覆盖点击事件", () => {
  const vm = engine();
  const before = vm.run({
    type: "install",
    program: compile(
      '{@body const [n,setN]=DIL.useState(2)}<stat value={n} unit="¥"/><button onClick={()=>setN(n+1)} value="增加"/>',
    ),
  });
  const after = vm.run({
    type: "event",
    target: find(before, "button").events.onClick,
  });
  const html = renderToStaticMarkup(
    <Renderer tree={after.tree} send={() => {}} />,
  );
  assert.match(html, />¥3</);
  assert.match(html, />增加</);
});
test("筛选后的 compact 使用可直接渲染的静态示例，遵守组件和动作范围", () => {
  const entry = defineComponent({
    name: "x-cost",
    display: true,
    description: "成本",
    example: "<x-cost amount={1}/>",
    props: z.object({ amount: z.number() }),
    render: () => null,
  });
  try {
    for (const components of [
      ["card", "stat", "button"],
      ["stat"],
      ["button"],
      ["card"],
      ["x-cost"],
    ]) {
      const system = promptFor({
        mode: "display",
        verbosity: "compact",
        components,
        displayActions: { inspect: "查看明细" },
      });
      const sample = system.split(
        "## Static syntax example with sample data\n\n",
      )[1];
      assert.ok(sample);
      assert.ok(parseDisplay(sample, false, { components }).length);
      assert.equal(
        sample.includes('action="inspect"'),
        components.includes("button"),
      );
      assert.doesNotMatch(sample, /onClick|DIL|suggest|copy|grid|chart/);
    }
    const noButtons = promptFor({
      mode: "display",
      components: ["card", "stat", "button"],
      displayActions: {},
    });
    assert.doesNotMatch(noButtons, /button|action=/);
    const structured = promptFor({
      mode: "display",
      components: ["card", "button"],
      displayActions: {
        order: defineAction("订单", z.strictObject({ id: z.number() })),
      },
    });
    assert.doesNotMatch(structured, /<button/);
    assert.match(structured, /<card/);
    assert.match(structured, /"id"/);
  } finally {
    entry.unregister();
  }
});
