import test from "node:test";
import assert from "node:assert/strict";
import { getEncoding } from "js-tiktoken";
import { z } from "zod";
import { defineAction, defineComponent } from "@intelligent-ui/react/display";
import {
  promptFor,
  prepareGeneration,
  noState,
} from "@intelligent-ui/react/server";
import { readConfig } from "../apps/demo/src/server/config";
import { formats, reports, fixture } from "../benchmarks/comparison";
import { budget, groups, schedule, systems } from "../benchmarks/prompt-cases";
import { grade } from "../benchmarks/prompt-grading";

test("minimal 只列出当前模式和名单内的标签，保留状态策略和事件边界", () => {
  const opts = {
    components: ["button", "stat", "slider"],
    verbosity: "minimal" as const,
  };
  const interactive = promptFor(opts);
  assert.match(interactive, /genui_state_snapshots/);
  assert.match(interactive, /slider.*onChange/);
  assert.match(interactive, /button.*onClick/);
  assert.doesNotMatch(interactive, /params|action:string|onClick.*onChange/);
  assert.doesNotMatch(
    promptFor({ ...opts, stateInjection: noState }),
    /genui_state_snapshots/,
  );
  const display = promptFor({ ...opts, mode: "display" });
  assert.match(display, /action:string/);
  assert.doesNotMatch(
    display,
    /onClick|onChange|slider|genui_state_snapshots|<card/,
  );
  assert.doesNotMatch(
    promptFor({ ...opts, mode: "display", displayActions: {} }),
    /button|action:|copy|suggest/,
  );
  assert.doesNotMatch(
    promptFor({ ...opts, mode: "display", components: [] }),
    /button|stat|card/,
  );
});
test("minimal 自定义组件保留必填字段、选定的可选字段和动作 Schema", () => {
  const entry = defineComponent({
    name: "quote-item",
    display: true,
    description: "报价",
    props: z.object({
      id: z.number(),
      note: z.string().optional(),
      secret: z.string().optional(),
      currency: z.string().optional(),
    }),
    minimalProps: ["currency", "secret"],
    hiddenProps: ["secret"],
    example: "<quote-item id={1}/>",
    render: () => null,
  });
  try {
    const open = defineAction(
      "打开报价",
      z.strictObject({ quoteId: z.number().positive() }),
    );
    const config = {
      ...readConfig({ IUI_PROMPT_VERBOSITY: "minimal" }),
      mode: "display" as const,
      components: ["quote-item", "button"],
      displayActions: { open },
    };
    const p = promptFor(config);
    assert.match(p, /quote-item\(id:number,currency\?:string\)/);
    assert.match(p, /quoteId/);
    assert.doesNotMatch(p, /secret|note|suggest/);
    assert.equal(
      prepareGeneration(config, "问", [], [], new AbortController().signal)
        .request.messages[0].content,
      p,
    );
  } finally {
    entry.unregister();
  }
  assert.throws(() => readConfig({ IUI_PROMPT_VERBOSITY: "bad" }));
});
test("三方预算严格一致，原生组保持默认，任务次序和请求数可复核", () => {
  const token = getEncoding("o200k_base");
  const plan = [...schedule()];
  assert.equal(plan.length, 18);
  for (const f of formats) {
    assert.equal(token.encode(systems.budget[f]).length, budget);
    assert.notEqual(systems.native[f], systems.budget[f]);
    for (const group of groups)
      assert.deepEqual(
        plan
          .filter((t) => t.format === f && t.group === group)
          .map((t) => t.task),
        reports,
      );
  }
  for (const mode of ["display", "interactive"] as const) {
    const p = promptFor({
      mode,
      verbosity: "minimal",
      displayTemplate: "compatibility",
    });
    assert.ok(
      token.encode(p).length <
        token.encode(promptFor({ mode, displayTemplate: "compatibility" }))
          .length,
    );
    if (mode === "display") assert.ok(token.encode(p).length <= 250);
  }
});
test("语义评分允许数值和字符串等价、正文和状态引用，拒绝假卡片、错误数据及动作", () => {
  for (const f of formats) {
    const task = reports[1],
      source = fixture(f, task);
    assert.equal(grade(f, source, task).pass, true);
    for (const bad of [
      source.replace("details", "other"),
      source.replace("310", "311"),
      source.replace("咖啡店", "另一家"),
      "纯文字",
    ])
      assert.equal(grade(f, bad, task).pass, false);
  }
  const report = reports[0];
  const snippets = {
    display:
      '文字\n<card title="订单总览"><stat label="已完成" value={128}/></card>',
    mdocui: "摘要\n" + fixture("mdocui", report),
    "json-render":
      fixture("json-render", report).replace('"128"', '{"$state":"/n"}') +
      '{"op":"add","path":"/state/n","value":"128"}\n',
  };
  for (const f of formats)
    assert.deepEqual(grade(f, snippets[f], report), {
      pass: true,
      strict: false,
      reason: "",
    });
});
