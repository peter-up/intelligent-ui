import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { z } from "zod";
import {
  Display,
  DisplayParser,
  parseDisplay,
  defineAction,
  defineComponent,
} from "@intelligent-ui/react/display";
import {
  applyUpdate,
  decodeUI,
  encodeUI,
  diff,
  type Frame,
  type VNode,
  type Update,
} from "@intelligent-ui/react/protocol";
import {
  promptFor,
  prepareGeneration,
  createUIResponse,
} from "@intelligent-ui/react/server";
import { prepareAction } from "../packages/react/src/display/actions";
import {
  createUISession,
  type UIResult,
} from "../packages/react/src/runtime/session";
import { compile } from "../packages/react/src/compiler";
import { engine, button, flatten } from "./helpers";
import { examples } from "../apps/demo/src/server/examples";
import { compare, formats, reports, fixture } from "../benchmarks/comparison";

test("逐字符分片保持代码围栏、反斜线、引号、嵌套数组和中文", () => {
  const sample = examples.find((x) => x.id === "summary")!.source;
  const source =
    '`<input/>`\n~~~js\n{@body x}\n~~~\n<https://example.org> \\<test> **🌍**\n<card title="a > b \\" ok"><text>7 &lt; 9</text></card>' +
    sample;
  const expected = parseDisplay(source);
  for (const step of [1, 2, 7, 64, source.length]) {
    const p = new DisplayParser({ strict: true });
    for (let i = 0; i < source.length; i += step)
      p.write(source.slice(i, i + step)).snapshot();
    assert.deepEqual(p.finish(), expected);
    assert.equal(p.stats.characters, source.length);
    assert.deepEqual(p.finish(), expected);
    assert.throws(() => p.write("x"));
  }
});
test("已闭合节点保留引用，未闭合路径独立，fork 不改写旧快照", () => {
  const p = new DisplayParser().write(
    '<card><stat label="A" value={2}/><text>甲',
  );
  const first = p.snapshot()[0] as VNode;
  const copy = p.fork().write("乙</text></card>").finish()[0] as VNode;
  const second = p.write("丙</text></card>").finish()[0] as VNode;
  assert.equal(p.stats.tags, 5);
  assert.equal(first.children[0], second.children[0]);
  assert.equal(first.children[0], copy.children[0]);
  assert.notEqual(first, second);
  assert.deepEqual(
    [first, copy, second].map((n) => (n.children[1] as VNode).children[0]),
    ["甲", "甲乙", "甲丙"],
  );
});
test("破损标签隔离、错位闭合与恢复不放行未完成按钮", () => {
  for (const bad of [
    "<stat value={1+2}/>",
    "<stat value={1",
    '<weird><button action="delete">删除</button></weird>',
    '<stat label="坏掉\n',
    "<input/>",
    '<text onClick="x"/>',
  ]) {
    const p = new DisplayParser().write(
      "<card><text>前</text>" + bad + "<text>后</text></card>",
    );
    const nodes = flatten(p.finish());
    assert.deepEqual(
      nodes.filter((n) => n.type === "text").map((n) => n.children),
      [["前"], ["后"]],
    );
    assert.ok(nodes.some((n) => n.type === "#error"));
    assert.ok(!nodes.some((n) => n.type === "button"));
    assert.ok(p.diagnostics.length);
  }
  const p = new DisplayParser().write(
    '<card><text>A</card><button action="go">go',
  );
  const old = p.snapshot()[1] as VNode;
  assert.equal(old.props.disabled, true);
  assert.equal((p.finish()[1] as VNode).type, "#error");
  assert.equal(p.diagnostics.length, 2);
  const partial = new DisplayParser().write("<card><sta");
  assert.equal(flatten(partial.snapshot()).at(-1)?.type, "#loading");
  assert.equal(
    flatten(partial.write("t value={2}/></card>").finish()).at(-1)?.type,
    "stat",
  );
});
test("控制流和长度限制不可拆包绕开，代码块里的示例保持纯文本", () => {
  assert.throws(() => parseDisplay('<text label={"abc"+x}/>'));
  for (const text of ["%%js", "{@body", "{#if ", "{#each "]) {
    const p = new DisplayParser();
    assert.throws(() => {
      for (const c of text) p.write(c);
    }, /Display mode/);
  }
  assert.throws(
    () => new DisplayParser().write("x".repeat(50000)).write("y".repeat(30001)),
    /length limit/,
  );
  assert.throws(
    () => new DisplayParser().write("<card>".repeat(71)),
    /too deep/,
  );
  assert.throws(
    () => new DisplayParser().write("<stat/>".repeat(4501)),
    /Too many/,
  );
});
test("动作契约驱动提示和宿主校验，旧函数仅接受字符串", () => {
  const open = defineAction(
    "打开详情",
    z.strictObject({ id: z.number().int().positive() }),
  );
  let id = 0;
  const actions = {
    open: open.handle((arg) => {
      id = arg.id;
    }),
    old: () => {
      id = -1;
    },
  };
  const call = prepareAction(actions, "open", { id: 32 }, true);
  assert.ok(call);
  assert.equal(id, 0);
  call();
  assert.equal(id, 32);
  for (const data of [{ id: 0 }, { id: 32, extra: 1 }, "32", null])
    assert.equal(prepareAction(actions, "open", data, true), undefined);
  assert.equal(prepareAction(actions, "old", {}, true), undefined);
  assert.equal(prepareAction(actions, "constructor", "x"), undefined);
  const html = (id: number) =>
    renderToStaticMarkup(
      createElement(Display, {
        actions,
        source: '<button action="open" params={{id:' + id + "}}>详情</button>",
      }),
    );
  assert.match(html(0), / disabled=""/);
  assert.doesNotMatch(html(1), / disabled=""/);
  assert.throws(() =>
    parseDisplay('<button action="open" params={{id:2}} value="x"/>'),
  );
  const prompt = promptFor({
    mode: "display",
    components: ["button"],
    displayActions: { open },
  });
  assert.match(prompt, /open — 打开详情/);
  assert.match(prompt, /"id":\{"type":"integer"/);
  assert.doesNotMatch(prompt, /suggest|copy|grid|<card/);
});
test("同一组件选择用于两种提示、独立展示、模型请求和交互事件后校验", () => {
  const opt = { components: ["stat"], verbosity: "detailed" as const };
  for (const mode of ["interactive", "display"] as const) {
    const detailed = promptFor({ ...opt, mode });
    const compact = promptFor({ ...opt, mode, verbosity: "compact" });
    assert.match(detailed, /stat — A metric/);
    assert.doesNotMatch(detailed, /button|<text|<card|slider|stepper|<image/);
    assert.match(compact, /stat/);
    assert.ok(compact.length < detailed.length);
    const { request } = prepareGeneration(
      { ...opt, mode, key: "", url: "", model: "test" },
      "问",
      [],
      [],
      new AbortController().signal,
    );
    assert.equal(request.messages[0].content, detailed);
  }
  assert.throws(() => parseDisplay("<card/>", false, opt));
  const vm = engine();
  const f = vm.run({
    type: "install",
    components: ["button"],
    program: compile(
      "{@body const [n,setN]=DIL.useState(0)}<button onClick={()=>setN(1)}>打开</button>{#if n}<stat value={1}/>{/if}",
    ),
  });
  assert.throws(
    () => vm.run({ type: "event", target: button(f) }),
    /Component not enabled/,
  );
});
test("自定义组件通过统一定义投影详细属性，展示隐藏事件", () => {
  const entry = defineComponent({
    name: "cost",
    description: "成本",
    display: true,
    props: z.object({ amount: z.number() }),
    events: { onSelect: z.string() },
    render: () => null,
    example: "<cost amount={1}/>",
  });
  try {
    const display = promptFor({
      mode: "display",
      components: ["cost"],
      verbosity: "detailed",
    });
    assert.match(display, /cost — 成本 amount:number/);
    assert.doesNotMatch(display, /onSelect/);
    assert.match(promptFor({ components: ["cost"] }), /onSelect:string/);
  } finally {
    entry.unregister();
  }
});
test("双模式版本化快照与更新可传输，增量不复制固定节点", () => {
  const a: Frame = {
    revision: 1,
    state: {},
    tree: parseDisplay("<card><text>固定内容</text></card>"),
  };
  const b: Frame = {
    revision: 2,
    state: {},
    tree: parseDisplay("<card><text>固定内容</text><stat value={12}/></card>"),
  };
  const vm = engine();
  const f = vm.run({
    type: "install",
    program: compile(
      "{@body const [n,setN]=DIL.useState(0)}<button onClick={()=>setN(1)}>{n}</button>",
    ),
  });
  const g = vm.run({ type: "event", target: button(f) });
  for (const [prev, next] of [
    [a, b],
    [f, g],
  ]) {
    const record = decodeUI(encodeUI(prev));
    assert.ok(record.kind === "frame");
    assert.deepEqual(record.data, prev);
    const bytes = encodeUI(diff(prev, next));
    assert.doesNotMatch(bytes, /固定内容/);
    const patch = decodeUI(bytes);
    assert.ok(patch.kind === "update");
    assert.deepEqual(applyUpdate(prev, patch.data), next);
    assert.throws(() => applyUpdate(next, patch.data));
  }
  assert.equal(diff(a, b).edits[0].kind, "append");
  assert.throws(() =>
    decodeUI(encodeUI(a).replace('"version":1', '"version":2')),
  );
  assert.throws(() => decodeUI('{"__proto__":{}}'));
  assert.throws(() =>
    applyUpdate(a, {
      base: 1,
      revision: 2,
      edits: [{ kind: "set", path: [10], value: "bad" }],
    }),
  );
});
test("纯展示流的局部补丁可重放，应用与服务端白名单取交集", async () => {
  let previous: Frame | undefined;
  const updates: Update[] = [];
  const result = await new Promise<UIResult>((resolve) => {
    createUISession(
      {
        mode: "display",
        components: ["stat", "button"],
        connect: async () =>
          createUIResponse(
            [
              "<stat value={1}/>",
              "<card/>",
              '<button action="x">X</button>',
              "<stat value={2}/>",
            ],
            { components: ["stat", "card"], mode: "display", intervalMs: 0 },
          ),
        onUpdate: (u) => updates.push(u),
        onFinish: resolve,
      },
      () => {},
    );
  });
  for (const update of updates) {
    const record = decodeUI(encodeUI(update));
    assert.ok(record.kind === "update");
    previous = applyUpdate(previous, record.data);
  }
  assert.deepEqual(previous, result.frame);
  assert.equal(result.diagnostics?.length, 2);
  assert.deepEqual(
    flatten(previous!.tree).map((n) => n.type),
    ["stat", "#error", "#error", "stat"],
  );
});
test("三方评测拒绝数据缺失与动作错误，不能只看语法", () => {
  const report = reports[1];
  for (const format of formats) {
    const source = fixture(format, report);
    assert.ok(compare(format, source, report, 1).pass);
    assert.ok(
      !compare(format, source.replace("details", "noop"), report, 7).pass,
    );
    assert.ok(!compare(format, source.replace("310", "999"), report, 7).pass);
  }
});
