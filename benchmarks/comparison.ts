import { createSpecStreamCompiler } from "@json-render/core";
import { StreamingParser, allDefinitions, type ASTNode } from "@mdocui/core";
import { DisplayParser } from "@intelligent-ui/react/display";
import type { Child } from "@intelligent-ui/react/protocol";
import { isDeepStrictEqual } from "node:util";

export const formats = ["display", "mdocui", "json-render"] as const;
export type Format = (typeof formats)[number];
export type Report = {
  title: string;
  rows: [string, string][];
  button?: string;
};
export const reports: Report[] = [
  { title: "订单总览", rows: [["已完成", "128"]] },
  {
    title: "咖啡店",
    rows: [
      ["收入", "¥310"],
      ["成本", "¥120"],
    ],
    button: "查看详情",
  },
  {
    title: "工作日销量",
    rows: ["周一", "周二", "周三", "周四", "周五"].map((day, i) => [
      day,
      String([18, 24, 22, 28, 36][i]),
    ]),
  },
];
const names = new Set(["card", "stat", "button"]);
const schemas = new Map(
  allDefinitions.filter((d) => names.has(d.name)).map((d) => [d.name, d.props]),
);
type Item = {
  type: string;
  props: Record<string, unknown>;
  children?: string[];
  on?: { press: { action: string } };
};
type Spec = { root: string; elements: Record<string, Item> };
const json = JSON.stringify;
function fields(props: Item["props"]) {
  return Object.entries(props)
    .map(([k, v]) => k + "=" + json(v))
    .join(" ");
}
export function fixture(format: Format, report: Report) {
  const children: Item[] = report.rows.map(([label, value]) => ({
    type: "stat",
    props: { label, value },
  }));
  if (report.button)
    children.push({
      type: "button",
      props: { label: report.button, action: "details" },
    });
  const title = report.title;
  if (format === "display")
    return [
      "<card title=" + json(title) + ">",
      ...children.map((c) => "<" + c.type + " " + fields(c.props) + "/>"),
      "</card>",
    ].join("\n");
  if (format === "mdocui")
    return [
      "{% card title=" + json(title) + " %}",
      ...children.map((c) => "{% " + c.type + " " + fields(c.props) + " /%}"),
      "{% /card %}",
    ].join("\n");
  const line = (path: string, value: unknown) =>
    json({ op: "add", path, value });
  const ids = children.map((_, i) => "s" + i);
  return (
    [
      line("/root", "r"),
      line("/elements/r", { type: "card", props: { title }, children: ids }),
      ...children.map((item, i) =>
        line(
          "/elements/" + ids[i],
          item.type === "button"
            ? {
                type: "button",
                props: { label: item.props.label },
                on: { press: { action: "details" } },
              }
            : item,
        ),
      ),
    ].join("\n") + "\n"
  );
}
const sample: Report = {
  title: "展览",
  rows: [["访客", "600"]],
  button: "查看详情",
};
export function instructions(format: Format) {
  const syntax = {
    display:
      "用 JSX 风格静态标签。使用 card、stat、button。button 的 action 属性值为 details。",
    mdocui:
      "用 Markdoc 风格标签。使用 card、stat、button。button 的 action 属性值为 details。",
    "json-render":
      "用 SpecStream JSONL，每行一条 add 补丁。先 /root，再逐条 /elements/ID。使用 card、stat、button。按钮用 on.press.action 指定 details。",
  }[format];
  return [
    "只输出一张卡片，禁止解释、注释和代码围栏。",
    syntax,
    "所有属性值使用字符串，保留原顺序和单位。只在明确要求时添加按钮。下面是一个无关示例。",
    fixture(format, sample),
  ].join("\n");
}
export function question(r: Report) {
  return (
    "卡片标题为「" +
    r.title +
    "」，指标按顺序为 " +
    r.rows.map(([k, v]) => k + "=" + v).join("、") +
    (r.button
      ? "。末尾添加「" + r.button + "」按钮，动作 details。"
      : "。不加按钮。")
  );
}
interface Reader {
  push(chunk: string): void;
  finish(): unknown;
}
function open(format: Format): Reader {
  if (format === "display") {
    const p = new DisplayParser({ components: [...names], strict: true });
    return {
      push(s) {
        p.write(s).snapshot();
      },
      finish: () => p.finish(),
    };
  }
  if (format === "mdocui") {
    const p = new StreamingParser({ knownTags: names });
    return {
      push(s) {
        p.write(s);
        p.getSnapshot();
      },
      finish() {
        p.flush();
        if (p.getMeta().errors.length) throw Error("invalid tags");
        return p.getNodes();
      },
    };
  }
  const p = createSpecStreamCompiler<Spec>();
  return {
    push(s) {
      p.push(s);
    },
    finish() {
      p.push("\n");
      return p.getResult();
    },
  };
}
function check(ok: unknown): asserts ok {
  if (!ok) throw Error("invalid structure");
}
function normalize(format: Format, output: unknown): Item[] {
  if (format === "json-render") {
    const { root, elements } = output as Spec;
    const card = elements[root],
      ids = card.children!;
    check(
      card.type === "card" &&
        ids?.length &&
        Object.keys(elements).length === ids.length + 1 &&
        new Set(ids).size === ids.length,
    );
    return [
      { type: "card", props: card.props },
      ...ids.map((id) => {
        const n = elements[id];
        check(!n.children?.length);
        return n.type === "button"
          ? {
              type: n.type,
              props: { label: n.props.label, action: n.on?.press?.action },
            }
          : { type: n.type, props: n.props };
      }),
    ];
  }
  type Component = {
    type: string;
    props: Record<string, unknown>;
    children: Component[];
  };
  function fromMdoc(nodes: ASTNode[]): Component[] {
    return nodes.flatMap((n) => {
      if (n.type === "prose") {
        check(!n.content.trim());
        return [];
      }
      check(schemas.get(n.name)?.safeParse(n.props).success);
      return [
        { type: n.name, props: { ...n.props }, children: fromMdoc(n.children) },
      ];
    });
  }
  function fromDisplay(nodes: Child[]): Component[] {
    return nodes.map((n) => {
      if (typeof n === "string")
        return { type: "prose", props: { text: n.trim() }, children: [] };
      return {
        type: n.type,
        props: n.props,
        children: fromDisplay(n.children),
      };
    });
  }
  const nodes =
    format === "display"
      ? fromDisplay(output as Child[])
      : fromMdoc(output as ASTNode[]);
  check(nodes.length === 1 && nodes[0].type === "card");
  const root = nodes[0];
  return [
    { type: root.type, props: root.props },
    ...root.children.map((n) => {
      if (
        n.type === "button" &&
        n.children.length === 1 &&
        n.children[0].type === "prose"
      )
        return {
          type: n.type,
          props: { ...n.props, label: n.children[0].props.text },
        };
      check(!n.children.length);
      return { type: n.type, props: n.props };
    }),
  ];
}

// Never feed arbitrary model-specified patch paths into the comparison adapter.
function checkLines(s: string) {
  for (const line of s.trim().split("\n")) {
    const p = JSON.parse(line);
    check(
      p.op === "add" &&
        /^\/(?:root|elements\/[a-zA-Z0-9_-]+)$/.test(p.path) &&
        !/(?:__proto__|prototype|constructor)/.test(p.path),
    );
  }
}
export function compare(
  format: Format,
  source: string,
  expected: Report,
  step: number,
) {
  if (format === "json-render") checkLines(source);
  const start = performance.now();
  const parser = open(format);
  for (let i = 0; i < source.length; i += step)
    parser.push(source.slice(i, i + step));
  const output = parser.finish();
  const elapsed = performance.now() - start;
  const items = normalize(format, output);
  const target: Item[] = [
    { type: "card", props: { title: expected.title } },
    ...expected.rows.map(([label, value]) => ({
      type: "stat",
      props: { label, value },
    })),
  ];
  if (expected.button)
    target.push({
      type: "button",
      props: { label: expected.button, action: "details" },
    });
  return { elapsed, pass: isDeepStrictEqual(items, target) };
}
