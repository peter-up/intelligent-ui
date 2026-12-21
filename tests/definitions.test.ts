import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { z } from "zod";
import {
  catalog,
  defineComponent,
  publicComponents,
} from "../packages/react/src/components/catalog";
import { playgroundExamples } from "../packages/react/src/components/reference";
import { buildPrompt } from "../packages/react/src/server/prompt";
import { compile } from "../packages/react/src/compiler";
import { Renderer } from "../packages/react/src/renderer/Renderer";
import { engine, find } from "./helpers";

for (const entry of publicComponents()) {
  test("组件示例 · " + entry.name, () => {
    const program = compile(entry.example);
    assert.deepEqual(program.recoveryDiagnostics, []);
    const f = engine().run({ type: "install", program });
    const node = find(f, entry.name);
    assert.ok(node, "示例必须包含它展示的组件");
    assert.ok(entry.props.safeParse(node.props).success);
    assert.ok(buildPrompt().includes(entry.name + " — " + entry.description));
  });
}
test("新增一个组件就能生成公开契约、示例、提示词、视图以及事件校验", () => {
  const name = "demo-score";
  const example =
    "{@body const [n,setN]=DIL.useState(2)}<demo-score value={n} onRate={v=>setN(v.score)}/>";
  const definition = defineComponent({
    name,
    description: "测试评分",
    props: z.object({ value: z.number() }),
    events: { onRate: z.object({ score: z.number().max(5) }) },
    example,
    render: ({ props, emit }) =>
      createElement(
        "button",
        { onClick: () => emit("onRate", { score: 5 }) },
        props.value,
      ),
  });
  try {
    assert.ok(
      buildPrompt().includes(
        "demo-score — 测试评分 value:number onRate:object",
      ),
    );
    const ref = playgroundExamples().find((x) => x.name === name);
    assert.equal(ref?.example, example);
    assert.deepEqual(ref?.events, [{ name: "onRate", type: "object" }]);
    const vm = engine(),
      before = vm.run({ type: "install", program: compile(example) });
    const target = find(before, name).events.onRate;
    assert.ok(target);
    assert.throws(
      () => vm.run({ type: "event", target, value: { score: 9 } }),
      /event argument/,
    );
    const after = vm.run({ type: "event", target, value: { score: 5 } });
    assert.equal(after.state.n, 5);
    assert.match(
      renderToStaticMarkup(
        createElement(Renderer, { tree: after.tree, send() {} }),
      ),
      /<button>5<\/button>/,
    );
    assert.throws(
      () =>
        vm.run({
          type: "install",
          program: compile("<demo-score value={2} onUnknown={()=>1}/>"),
        }),
      /Event not allowed/,
    );
  } finally {
    definition.unregister();
  }
  assert.equal(catalog.has(name), false);
  assert.ok(!buildPrompt().includes("demo-score"));
  assert.ok(!playgroundExamples().some((e) => e.name === name));
});
test("评分约束、简写绑定和回调仍在 QuickJS 中运行", () => {
  const vm = engine();
  const before = vm.run({
    type: "install",
    program: compile('<rating bind="score" value={3}/>'),
  });
  const target = find(before, "rating").events.onChange;
  for (const value of [6, -1, 2.1, "3"])
    assert.throws(
      () => vm.run({ type: "event", target, value }),
      /event argument/,
    );
  assert.equal(vm.run({ type: "event", target, value: 4 }).state.score, 4);
  assert.throws(
    () => vm.run({ type: "install", program: compile("<rating value={10}/>") }),
    /invalid prop/,
  );
});
test("保留标签、非法事件与空示例不能注册", () => {
  const options = {
    description: "测试",
    props: z.object({}),
    example: "<box/>",
    render: () => null,
  };
  assert.throws(
    () => defineComponent({ ...options, name: "box" }),
    /conflicting/,
  );
  assert.throws(
    () =>
      defineComponent({ ...options, name: "bad", events: { click: z.void() } }),
    /event name/,
  );
  assert.throws(
    () => defineComponent({ ...options, name: "bad", example: "" }),
    /example/,
  );
});
