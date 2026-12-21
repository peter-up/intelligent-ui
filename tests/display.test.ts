import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { z } from "zod";
import {
  Display,
  defineComponent,
  type DisplayActions,
} from "@intelligent-ui/react/display";
import type { UIResult } from "@intelligent-ui/react";
import {
  buildDisplayPrompt,
  buildPrompt,
  createUIResponse,
  prepareGeneration,
} from "@intelligent-ui/react/server";
import { parseDisplay } from "../packages/react/src/display/parse";
import { examples } from "../apps/demo/src/server/examples";
import { createUISession } from "../packages/react/src/runtime/session";

const summary = examples.find((e) => e.id === "summary")!.source;
const render = (source: string, actions?: DisplayActions, streaming = false) =>
  renderToStaticMarkup(createElement(Display, { source, actions, streaming }));

test("纯展示直出 React，流式标签和代码围栏保持原意", () => {
  for (let i = 1; i < summary.length; i++)
    parseDisplay(summary.slice(0, i), true);
  const tree = parseDisplay(summary);
  assert.equal(tree.length, 2);
  assert.match(JSON.stringify(tree), /"label":"周三","value":22/);
  assert.match(
    render("<card><text>今日 **128** 单</text></card>"),
    /<strong>128<\/strong>/,
  );
  const code = "`<input/>`\n\n```js\n{@body bad()}\n<html/>\n```";
  assert.deepEqual(parseDisplay(code), [
    { type: "markdown", props: {}, children: [code], events: {} },
  ]);
});
test("只允许应用显式提供的动作，未完成的按钮不可操作", () => {
  const actions = {
    select: () => {
      throw Error("unexpected dispatch");
    },
  };
  const prefix = '<button action="select" value="12">选择';
  assert.match(render(prefix, actions, true), / disabled=""/);
  assert.doesNotMatch(render(prefix + "</button>", actions), / disabled=""/);
  assert.match(render(prefix + "</button>"), / disabled=""/);
  assert.match(
    render('<button action="constructor">选择</button>', actions),
    / disabled=""/,
  );
});
test("纯展示拒绝执行语法、危险属性和未获准的组件", () => {
  for (const source of [
    "{@body const a=1}",
    "%%js x()",
    "{#if a}",
    "<input/>",
    "<html/>",
    "<script/>",
    '<text bind="test"/>',
    '<text onclick="bad"/>',
    "<stat value={1+2}/>",
    "<text key={NaN}/>",
    "<text label={{__proto__:{}}}/>",
    "<button>默认</button>",
    "<card></box>",
    "<card>",
    "<box>".repeat(71),
    "x".repeat(80001),
  ]) {
    assert.throws(() => parseDisplay(source), source.slice(0, 60));
  }
});
test("自定义组件需显式启用展示，同步影响解析器和系统提示", () => {
  for (const display of [false, true]) {
    const entry = defineComponent({
      name: "ReadOnlyItem",
      category: "样例",
      description: "示例",
      display,
      props: z.object({ amount: z.number() }),
      example: "<ReadOnlyItem amount={4}/>",
      render: ({ props }) => String(props.amount),
    });
    try {
      assert.equal(buildDisplayPrompt().includes(entry.name), display);
      if (display) {
        assert.match(render(entry.example), />4</);
        assert.throws(() => parseDisplay("<ReadOnlyItem/>"));
      } else assert.throws(() => parseDisplay(entry.example));
    } finally {
      entry.unregister();
    }
  }
});
test("纯展示系统提示按宿主动作生成，用户问题不包装状态", () => {
  const system = buildDisplayPrompt();
  assert.ok(system.length < buildPrompt().length);
  assert.doesNotMatch(system, /DIL\.|genui_state_snapshots|onClick|slider/);
  assert.doesNotMatch(buildDisplayPrompt({}), /button|suggest|copy/);
  const { request } = prepareGeneration(
    {
      key: "",
      url: "",
      model: "test",
      mode: "display",
      displayActions: { open: "打开订单" },
    },
    "订单",
    [],
    [{ message_id: "1", root: { n: 42 } }],
    new AbortController().signal,
  );
  assert.match(request.messages[0].content, /open — 打开订单/);
  assert.doesNotMatch(request.messages[0].content, /suggest|copy/);
  assert.equal(request.messages[1].content, "订单");
});

test("纯展示 SSE 不包含编译产物，不创建运行时或触发状态回调", async () => {
  const response = createUIResponse([summary.slice(0, 50), summary.slice(50)], {
    mode: "display",
    intervalMs: 0,
    finalize: () => {
      throw Error("unexpected compile");
    },
  });
  const raw = await response.clone().text();
  assert.match(raw, /"source_format":"display"/);
  assert.doesNotMatch(raw, /model_dil_v2|failed/);
  const frames: UIResult[] = [];
  let workers = 0,
    states = 0;
  const answer = await new Promise<UIResult>((resolve) => {
    createUISession(
      {
        connect: async () => response,
        onState: () => states++,
        onFinish: resolve,
      },
      (r) => frames.push(r),
      () => {
        workers++;
        throw Error("unexpected worker");
      },
    );
  });
  assert.equal(answer.error, "");
  assert.equal(answer.mode, "display");
  assert.ok(frames.some((f) => f.frame && f.busy && f.source !== summary));
  assert.deepEqual(answer.frame?.tree, parseDisplay(summary));
  assert.equal(answer.program, undefined);
  assert.equal(states, 0);
  assert.equal(workers, 0);
});
test("显式选择展示后即使收到交互流也不会执行", async () => {
  const response = createUIResponse(["{@body const a=1}<text>{a}</text>"]);
  let workers = 0;
  const answer = await new Promise<UIResult>((resolve) => {
    createUISession(
      { mode: "display", connect: async () => response, onFinish: resolve },
      () => {},
      () => {
        workers++;
        throw Error("unexpected worker");
      },
    );
  });
  assert.match(answer.error, /Display mode/);
  assert.equal(answer.frame, undefined);
  assert.equal(workers, 0);
});

test("独立展示组件的浏览器构建不依赖编译器、Worker 或 WASM", async () => {
  const { build } = await import("esbuild");
  const { metafile } = await build({
    entryPoints: ["apps/demo/examples/display.tsx"],
    conditions: ["style"],
    platform: "browser",
    bundle: true,
    metafile: true,
    write: false,
    outdir: "out",
    logLevel: "silent",
  });
  const files = Object.keys(metafile.inputs);
  assert.ok(files.some((f) => f.endsWith("display/parse.ts")));
  assert.deepEqual(
    files.filter((f) => /src\/(runtime|compiler)\/|quickjs|\.wasm/.test(f)),
    [],
  );
});
