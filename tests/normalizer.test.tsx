import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { renderToStaticMarkup } from "react-dom/server";
import { z } from "zod";
import {
  defineComponent as defineContract,
  standardNames,
  standardContracts,
  normalizeProps,
  type Child,
  type VNode,
} from "@intelligent-ui/react/protocol";
import {
  defineComponent,
  Display,
  UIProvider,
} from "@intelligent-ui/react/headless-react";
import { normalizeTree } from "@intelligent-ui/react/normalizer";
import {
  parseDisplayWithDiagnostics,
  parseDisplay,
  DisplayParser,
  createUISession,
  type UIResult,
} from "@intelligent-ui/react/runtime";
import { compile, createUIResponse } from "@intelligent-ui/react/server";
import { SCENARIOS } from "../benchmarks/openui/catalog";
import { judgeStructure } from "../benchmarks/openui/score";
import { normalizationCases } from "./normalizer-cases";
import { engine, flatten } from "./helpers";

// Independent, authored corrections to the archived model responses. The
// expected tree goes through strict parsing without any recovery.
function corrected(source: string) {
  return source
    .replace(
      /<TextContent size="(small|large)">([^<]+)<\/TextContent>/g,
      (_, size, text) =>
        '<TextContent size="' + size + '" text=' + JSON.stringify(text) + "/>",
    )
    .replace(/(<BarChart [^>]*?)variant="linear"/g, '$1variant="grouped"')
    .replaceAll("<ListBlock variant={number}>", '<ListBlock variant="number">')
    .replace(
      /(<FormControl label="To">[\s\S]*?<\/Select>)(\s*<FormControl label="Amount"[\s\S]*?<\/FormControl>)\s*<\/FormControl>/,
      "$1</FormControl>$2",
    );
}
const options = { components: standardNames };
for (const {
  brief,
  source,
  index,
  sha,
  expected,
  reason,
} of normalizationCases) {
  test("Normalizer · GPT-6 Luna #" + index + " " + brief, () => {
    assert.equal(createHash("sha256").update(source).digest("hex"), sha);
    const q = SCENARIOS.find((q) => q.name === brief)!;
    assert.deepEqual(judgeStructure(q, "display", source).issues, [reason]);
    assert.throws(() => parseDisplay(source, false, options));
    const reference = corrected(source);
    assert.equal(judgeStructure(q, "display", reference).assertions, true);
    const result = parseDisplayWithDiagnostics(source, options);
    assert.deepEqual(result.diagnostics, []);
    assert.deepEqual(
      result.repairs.map(({ code, line }) => ({ code, line })),
      expected,
    );
    for (const r of result.repairs) {
      assert.ok(r.before && r.after && r.path.length);
      assert.ok(
        source
          .split("\n")
          [r.line! - 1].slice(r.column! - 1)
          .startsWith("<" + r.component + " "),
      );
    }
    assert.deepEqual(result.tree, parseDisplay(reference, false, options));
    assert.deepEqual(normalizeTree(result.tree), {
      tree: result.tree,
      repairs: [],
    });
    const parser = new DisplayParser(options);
    for (let i = 0; i < source.length; i += 17) {
      parser.write(source.slice(i, i + 17));
      const n = parser.repairs.length;
      parser.snapshot();
      assert.equal(parser.repairs.length, n);
    }
    assert.deepEqual(parser.finish(), result.tree);
    assert.deepEqual(parser.finish(), result.tree);
    assert.deepEqual(parser.repairs, result.repairs);
  });
}
test("自有组件可声明所有字段映射，正式字段优先，严格模式不修复", () => {
  const entry = defineComponent({
    name: "HostMetric",
    description: "计数",
    display: true,
    props: z.object({
      count: z.number(),
      tone: z.enum(["quiet", "bright"]),
      caption: z.string(),
    }),
    normalize: {
      aliases: { n: "count" },
      coerce: { count: "number" },
      enumAliases: { tone: { low: "quiet" } },
      bareEnums: { tone: ["quiet", "bright"] },
      textFromChildren: "caption",
    },
    example: '<HostMetric count={2} tone="quiet" caption="人"/>',
    render: ({ props }) => (
      <b>
        {props.caption}
        {props.count}
      </b>
    ),
  });
  try {
    const source = '<HostMetric n="2" tone="low">人</HostMetric>';
    const result = parseDisplayWithDiagnostics(source);
    assert.deepEqual(result.repairs.map((x) => x.code).sort(), [
      "child-text",
      "coerce",
      "enum-alias",
      "prop-alias",
    ]);
    assert.deepEqual(result.tree, parseDisplay(entry.example));
    assert.throws(() => parseDisplay(source));
    assert.match(
      renderToStaticMarkup(<Display source={source} />),
      /<b>人2<\/b>/,
    );
    const alternate = parseDisplayWithDiagnostics(
      '<HostMetric count={2} n="3" tone={quiet} caption="人"/>',
    );
    assert.deepEqual(
      alternate.tree,
      parseDisplay('<HostMetric count={2} n="3" tone="quiet" caption="人"/>'),
    );
    assert.deepEqual(
      alternate.repairs.map((x) => x.code),
      ["bare-enum"],
    );
    assert.throws(() =>
      parseDisplay('<HostMetric count={2} tone={quiet} caption="人"/>'),
    );
    for (const v of ["bad", "foo()", "window.location", "2+2"]) {
      const blocked = parseDisplayWithDiagnostics(
        '<HostMetric n="2" tone={' + v + "}>人</HostMetric>",
      );
      assert.equal(blocked.repairs.length, 0);
      assert.ok(blocked.diagnostics.length);
    }
  } finally {
    entry.unregister();
  }
});
test("银行转账即使用仅取一个子控件的 Adapter 也保留金额", () => {
  const source = normalizationCases.find((x) => x.index === 7)!.source;
  const html = renderToStaticMarkup(
    <UIProvider
      views={{
        FormControl: ({ parts, props }) => (
          <span>
            {String(props.label)}={String((parts![0] as VNode).props.name)}
          </span>
        ),
      }}
    >
      <Display source={source} />
    </UIProvider>,
  );
  assert.match(html, /To=transfer_to/);
  assert.match(html, /Amount=transfer_amount/);
  assert.equal(html.match(/Amount=transfer_amount/g)?.length, 1);
});
const v = (
  type: string,
  props: VNode["props"] = {},
  children: Child[] = [],
): VNode => ({ type, props, children, events: {} });
test("独立归一化只提升声明过的字段，保留事件、顺序和输入树", () => {
  const entry = defineContract({
    name: "FieldRow",
    description: "行",
    example: "<FieldRow><Input/></FieldRow>",
    props: z.object({}),
    normalize: { liftNested: { parents: ["Form"], inputs: ["Input"] } },
  });
  try {
    const input = v("Input", { name: "qty" });
    input.events.onChange = "token:onChange";
    const nested = v("FieldRow", { key: "amount" }, [input]);
    const outer = v("FieldRow", { key: "to" }, [v("Input"), nested]);
    const tree = [v("Form", {}, [outer, v("Buttons")])];
    const original = structuredClone(tree);
    const result = normalizeTree(tree);
    assert.deepEqual(tree, original);
    assert.deepEqual(result.tree, [
      v("Form", {}, [
        v("FieldRow", { key: "to" }, [v("Input")]),
        nested,
        v("Buttons"),
      ]),
    ]);
    assert.deepEqual(
      result.repairs.map((r) => r.code),
      ["lift-nested"],
    );
    assert.deepEqual(normalizeTree([outer]), { tree: [outer], repairs: [] });
  } finally {
    entry.unregister();
  }
});
test("分组和别名规则受限，歧义、非法和越权节点不视为修复", () => {
  const source =
    '<Card variant="row"><div><Badge text="完成" variant="success"/></div></Card>';
  const result = parseDisplayWithDiagnostics(source);
  assert.deepEqual(result.repairs.map((x) => x.code).sort(), [
    "enum-alias",
    "enum-alias",
    "group",
  ]);
  assert.throws(() => parseDisplay(source));
  for (const bad of [
    '<Card><div onclick="bad()"/></Card>',
    "<TextContent/>",
    '<Card><div style="x"/></Card>',
    '<FormControl label="x"><Input name="a"/><Input name="b"/></FormControl>',
    '<TextContent><Button label="go"/></TextContent>',
  ]) {
    const r = parseDisplayWithDiagnostics(bad);
    assert.ok(r.diagnostics.length, bad);
    assert.equal(r.repairs.length, 0);
  }
  assert.equal(
    parseDisplayWithDiagnostics(source, { components: ["Badge"] }).repairs
      .length,
    0,
  );
  assert.throws(() =>
    defineContract({
      name: "InvalidAlias",
      description: "x",
      props: z.object({ x: z.string() }),
      example: "<InvalidAlias/>",
      normalize: { aliases: { onClick: "x" } },
    }),
  );
});
test("多次快照和分支不重复提交修复，覆盖 100 条以上的诊断", () => {
  const p = new DisplayParser().write("<TextContent>例");
  const a = p.fork().write("子</TextContent>");
  assert.equal(a.repairs.length, 1);
  assert.equal(p.repairs.length, 0);
  p.write(
    "外</TextContent>" + "<TextContent>新</TextContent>".repeat(105),
  ).finish();
  assert.equal(p.repairs.length, 106);
  assert.equal(p.repairs[0].after, "例外");
  assert.equal(a.repairs[0].after, "例子");
});
test("Display 会话和 QuickJS 交互输出都把修复记录送回宿主", async () => {
  const source = "<TextContent>说明</TextContent>";
  const result = await new Promise<UIResult>((resolve) =>
    createUISession(
      {
        mode: "display",
        connect: async () =>
          createUIResponse([source], { mode: "display", intervalMs: 0 }),
        onFinish: resolve,
      },
      () => {},
    ),
  );
  assert.deepEqual(result.repairs, parseDisplayWithDiagnostics(source).repairs);
  const vm = engine();
  const frame = vm.run({ type: "install", program: compile(source) });
  assert.deepEqual(
    vm.repairs.map((x) => x.code),
    ["child-text"],
  );
  assert.equal(flatten(frame.tree)[0].props.text, "说明");
  vm.run({ type: "install", program: compile('<TextContent text="说明"/>') });
  assert.deepEqual(vm.repairs, []);
});

test("归一化前后都检查同级 key，流式预览不泄漏冲突键", () => {
  const p = new DisplayParser().write(
    '<Form name="x"><FormControl key="a" label="To"><Input name="to"/><FormControl key="a" label="Amount"><Input name="amount"/></FormControl>',
  );
  assert.ok(flatten(p.snapshot()).some((n) => n.type === "#error"));
  p.write("</FormControl></Form>").finish();
  assert.deepEqual(p.diagnostics, ["Duplicate sibling key"]);
  assert.deepEqual(p.repairs, []);
  const invalid = new DisplayParser().write('<Card key="x"/><Card key="x">');
  assert.deepEqual(
    flatten(invalid.snapshot()).map((n) => n.type),
    ["Card", "#error"],
  );
});

function unchanged(source: string) {
  const strict = parseDisplay(source);
  const tolerant = parseDisplayWithDiagnostics(source);
  assert.deepEqual(tolerant, { tree: strict, repairs: [], diagnostics: [] });
  const normalized = normalizeTree(strict);
  assert.equal(normalized.tree, strict);
  assert.deepEqual(normalized.repairs, []);
  return strict[0] as VNode;
}

test("70 个标准示例和 7 个合规副本均原样通过，不记录修复", () => {
  for (const { example } of standardContracts) unchanged(example);
  for (const { source } of normalizationCases) unchanged(corrected(source));
});

test("合法枚举、前导零、联合类型及已声明的空文本保持不变", () => {
  const entry = defineContract({
    name: "KeepValue",
    description: "校验优先",
    display: true,
    props: z.object({
      status: z.enum(["draft", "published"]),
      id: z.union([z.number(), z.string()]),
      size: z.union([z.literal("001"), z.literal(2)]),
      caption: z.string(),
      active: z.union([z.boolean(), z.literal("true")]),
    }),
    normalize: {
      enumAliases: { status: { draft: "published" } },
      coerce: { id: "number", size: "number" },
      bareEnums: { active: ["true"] },
      textFromChildren: "caption",
    },
    example:
      '<KeepValue status="draft" id="00123" size="001" caption="" active={true}/>',
  });
  try {
    const source = entry.example.replace("/>", ">内容</KeepValue>");
    const expected = {
      status: "draft",
      id: "00123",
      size: "001",
      caption: "",
      active: true,
    };
    assert.deepEqual(unchanged(source).props, expected);
    assert.deepEqual(normalizeProps(entry.name, expected, ["内容"]), expected);
    for (const text of ["", "原文"]) {
      const n = unchanged(
        '<TextContent text="' + text + '">替代文字</TextContent>',
      );
      assert.equal(n.props.text, text);
      assert.deepEqual(n.children, ["替代文字"]);
    }
    const invalid = source.replace('caption=""', "");
    const result = parseDisplayWithDiagnostics(invalid);
    assert.deepEqual((result.tree[0] as VNode).props, {
      ...expected,
      caption: "内容",
    });
    assert.deepEqual(
      result.repairs.map((x) => x.code),
      ["child-text"],
    );
    const vm = engine();
    for (const input of [source, invalid]) {
      const frame = vm.run({ type: "install", program: compile(input) });
      assert.deepEqual(flatten(frame.tree)[0].props, {
        ...expected,
        caption: input === source ? "" : "内容",
      });
      assert.equal(vm.repairs.length, input === source ? 0 : 1);
    }
  } finally {
    entry.unregister();
  }
});

test("多个别名指向同一缺失字段时拒绝猜测，复验失败不提交局部修复", () => {
  const entry = defineContract({
    name: "AliasTitle",
    display: true,
    description: "标题",
    props: z.object({ text: z.string(), status: z.enum(["ok", "wait"]) }),
    normalize: {
      aliases: { title: "text", caption: "text" },
      textFromChildren: "text",
      enumAliases: { status: { ready: "ok", bogus: "invalid" } },
    },
    example: '<AliasTitle text="标题" status="ok"/>',
  });
  try {
    unchanged('<AliasTitle text="正式" title="甲" caption="乙" status="ok"/>');
    for (const attrs of [
      'title="甲" caption="乙"',
      'caption="乙" title="甲"',
    ]) {
      const r = parseDisplayWithDiagnostics(
        "<AliasTitle " + attrs + ' status="ready"/>',
      );
      assert.ok(r.diagnostics.length);
      assert.deepEqual(r.repairs, []);
    }
    const conflict = parseDisplayWithDiagnostics(
      '<AliasTitle title="甲" status="ready">乙</AliasTitle>',
    );
    assert.ok(conflict.diagnostics.length);
    assert.deepEqual(conflict.repairs, []);
    const tree = [v("AliasTitle", { title: "甲", status: "bogus" })];
    assert.equal(normalizeTree(tree).tree, tree);
    assert.deepEqual(normalizeTree(tree).repairs, []);
    assert.deepEqual(
      parseDisplayWithDiagnostics('<AliasTitle title="甲" status="bogus"/>')
        .repairs,
      [],
    );
  } finally {
    entry.unregister();
  }
});

test("数字精度、标识符和组件显式转换的边界", () => {
  const e = defineContract({
    name: "AmountField",
    display: true,
    description: "金额",
    props: z.object({ amount: z.number() }),
    normalize: { coerce: { amount: "number" } },
    example: "<AmountField amount={1}/>",
  });
  try {
    for (const amount of [
      "9007199254740993",
      "9007199254740992",
      "0.10000000000000001",
      "00123",
      "1e2",
      "-0",
    ]) {
      const original = { amount };
      assert.equal(normalizeProps(e.name, original), original);
      const r = parseDisplayWithDiagnostics(
        '<AmountField amount="' + amount + '"/>',
      );
      assert.ok(r.diagnostics.length, amount);
      assert.deepEqual(r.repairs, []);
    }
    assert.deepEqual(normalizeProps(e.name, { amount: "12.5" }), {
      amount: 12.5,
    });
    const rejected = parseDisplayWithDiagnostics("<TextContent text={123}/>");
    assert.ok(rejected.diagnostics.length);
    assert.deepEqual(rejected.repairs, []);
  } finally {
    e.unregister();
  }
});

test("单系列柱图只在错误时回到组件默认值，多系列不推断分组方式", () => {
  const a = '<Series category="X" values={[1]}/>';
  const b = '<Series category="Y" values={[2]}/>';
  for (const t of ["BarChart", "HorizontalBarChart"]) {
    const chart = (attr: string, kids: string) =>
      "<" + t + ' labels={["A"]} ' + attr + ">" + kids + "</" + t + ">";
    for (const attr of ["", 'variant="grouped"', 'variant="stacked"'])
      unchanged(chart(attr, a + b));
    const single = parseDisplayWithDiagnostics(chart('variant="linear"', a));
    assert.equal((single.tree[0] as VNode).props.variant, "grouped");
    assert.deepEqual(
      single.repairs.map((r) => r.code),
      ["schema-default"],
    );
    const multi = parseDisplayWithDiagnostics(
      chart('variant="linear"', a + b) + '<TextContent text="保留"/>',
    );
    assert.deepEqual(multi.repairs, []);
    assert.match(multi.diagnostics[0], /variant/);
    assert.deepEqual(
      flatten(multi.tree).map((n) => n.type),
      ["#error", "TextContent"],
    );
  }
});

test("跨字段检查失败不能授权改写本身合法的属性", () => {
  const c = defineContract({
    name: "ReviewState",
    description: "审核",
    display: true,
    props: z
      .object({ state: z.enum(["draft", "published"]), final: z.boolean() })
      .refine((v) => !v.final || v.state === "published", { path: ["state"] }),
    normalize: { enumAliases: { state: { draft: "published" } } },
    example: '<ReviewState state="draft" final={false}/>',
  });
  try {
    unchanged(c.example);
    const result = parseDisplayWithDiagnostics(
      '<ReviewState state="draft" final={true}/>',
    );
    assert.ok(result.diagnostics.length);
    assert.deepEqual(result.repairs, []);
  } finally {
    c.unregister();
  }
});
