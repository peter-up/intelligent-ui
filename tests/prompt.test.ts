import { test } from "node:test";
import assert from "node:assert/strict";
import { buildPrompt } from "../packages/react/src/server/prompt";
import {
  promptExamples,
  modelMessages,
  componentGroups,
} from "../packages/react/src/server/prompt";
import { catalog } from "../packages/react/src/components/catalog";
import { engine, flatten } from "./helpers";
import { compile } from "../packages/react/src/compiler";
test("提示词来自组件目录", () => {
  assert.match(buildPrompt(), /segmented-control/);
  assert.match(buildPrompt(), /onChange/);
  assert.match(buildPrompt(), /image /);
});

test("模型目录覆盖公开组件，隐藏宿主内部标签和原始 HTML 属性", () => {
  const tags = componentGroups().flatMap((group) => group.tags);
  assert.deepEqual(
    tags.sort(),
    [...catalog.keys()]
      .filter((name) => !["markdown", "MemoryCite"].includes(name))
      .sort(),
  );
  assert.ok(
    !componentGroups()
      .flatMap((g) => g.fields)
      .includes("source"),
  );
});
test("快照和问题只出现在最后一条用户消息，不影响系统规则", () => {
  const snapshots = [
    { message_id: "turn-1", root: { n: 13, content: "hello-from-state" } },
  ];
  const messages = modelMessages(
    "计算新总价",
    [{ role: "assistant", content: "旧回答" }],
    snapshots,
  );
  assert.equal(messages[0].content, buildPrompt());
  assert.ok(!messages[0].content.includes("hello-from-state"));
  assert.equal(messages[2].role, "user");
  assert.deepEqual(JSON.parse(messages[2].content), {
    genui_state_snapshots: snapshots,
    question: "计算新总价",
  });
});
for (const { name, title, source } of promptExamples) {
  test("提示词示例可执行并响应操作 · " + title, () => {
    const vm = engine();
    const program = compile(source);
    assert.deepEqual(program.recoveryDiagnostics, []);
    assert.ok(buildPrompt().includes(source));
    const before = vm.run({ type: "install", program });
    const control = flatten(before.tree).find((n) => n.type === name);
    assert.ok(control);
    if (name !== "stepper" && name !== "segmented-control") return;

    assert.ok(control.events.onChange);
    const after = vm.run({
      type: "event",
      target: control.events.onChange,
      value: control.type === "stepper" ? 4 : "mi",
    });
    assert.notDeepEqual(after.state, before.state);
    assert.match(
      JSON.stringify(after.tree),
      control.type === "stepper" ? /300/ : /3\.11 mi/,
    );
  });
}
