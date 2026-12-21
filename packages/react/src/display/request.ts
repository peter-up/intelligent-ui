import { fromMarkdown } from "mdast-util-from-markdown";
import { gfmTaskListItemFromMarkdown } from "mdast-util-gfm-task-list-item";
import { gfmTaskListItem } from "micromark-extension-gfm-task-list-item";
import { catalog, validateNode } from "../protocol/catalog";
import type { Child, VNode } from "../protocol/types";
import type { Repair } from "../normalizer";

function make(
  type: string,
  props: VNode["props"],
  children: Child[] = [],
): VNode {
  return { type, props, children, events: {} };
}
const excluded =
  /\b(?:no|not|never|without|avoid|static|markdown|text only|plain text|example|explain how|template|printable|don[’']t)\b|不要|不需要|纯文本|示例|仅文字/i;

// Only an explicit, single-choice poll or checkable list can upgrade a
// standalone Markdown answer. Keep all prose outside the original list.
function options(source: string, request: string) {
  const poll = /\b(?:poll|vote|ballot)\b|投票|单选/i.test(request);
  const checklist =
    /\b(?:tick|check)\s+(?:\w+\s+)?off\b|\b(?:checkable|checklist|tickable)\b|勾选|打勾/i.test(
      request,
    );
  if (
    /^(?:what|why|when|how|explain|describe|compare|summarize|translate)\b|是什么|为什么|解释|举例|翻译/i.test(
      request.trim(),
    ) ||
    poll === checklist ||
    (poll &&
      /\b(?:multiple|many|rank|all that apply|multi-select)\b|多选/i.test(
        request,
      ))
  )
    return;
  if (source.length > 12000 || !/^[ \t]{0,3}[-*+]\s/m.test(source)) return;
  const ast = fromMarkdown(source, {
    extensions: [gfmTaskListItem()],
    mdastExtensions: [gfmTaskListItemFromMarkdown()],
  });
  if (
    ast.children.some((n) => !["list", "paragraph", "heading"].includes(n.type))
  )
    return;
  const lists = ast.children
    .filter((n) => n.type === "list")
    .filter(
      (l) =>
        !checklist || l.children.some((c) => typeof c.checked === "boolean"),
    );
  const list = lists[0];
  if (
    lists.length !== 1 ||
    list.ordered ||
    list.children.length < (poll ? 2 : 1) ||
    list.children.length > 64
  )
    return;
  const start = list.position?.start.offset,
    end = list.position?.end.offset;
  if (start == null || end == null) return;
  const items: VNode[] = [];
  const seen = new Set<string>();
  const keys = request
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
  const words = keys.join(" ");
  for (const li of list.children) {
    const p = li.children[0];
    if (
      li.children.length !== 1 ||
      p?.type !== "paragraph" ||
      p.children.length !== 1 ||
      p.children[0].type !== "text" ||
      (typeof li.checked === "boolean") !== checklist
    )
      return;
    const label = p.children[0].value.trim();
    if (!label || label.length > 120 || /[\r\n]/.test(label)) return;
    const id = label
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter(Boolean)
      .join(" ");
    if (!id || seen.has(id)) return;
    if (poll && !(" " + words + " ").includes(" " + id + " ")) return;
    seen.add(id);
    items.push(
      poll
        ? make("RadioItem", { label, value: label, description: "" })
        : make("CheckBoxItem", {
            label,
            name: label,
            description: "",
            defaultChecked: !!li.checked,
          }),
    );
  }
  const result: VNode[] = [];
  const before = source.slice(0, start),
    after = source.slice(end);
  if (before.trim()) result.push(make("markdown", {}, [before]));
  result.push(
    make(
      poll ? "RadioGroup" : "CheckBoxGroup",
      { name: poll ? "poll" : "checklist" },
      items,
    ),
  );
  if (after.trim()) result.push(make("markdown", {}, [after]));
  return result;
}

// Copy only a complete sequence of literal label-number pairs. An earlier
// dataset, missing pair, different order, extra number or transformation
// makes the request ambiguous. Never estimate points or replace a series.
function series(chart: VNode, request: string) {
  const labels = chart.props.labels;
  if (
    !Array.isArray(labels) ||
    labels.length < 2 ||
    labels.length > 100 ||
    chart.children.length ||
    !/\b(?:chart|graph|plot)\b|图表|柱状图|折线图/i.test(request) ||
    /\b(?:change|difference|growth|cumulative|average|percent|forecast|rate|normalize|total|ratio|compare with)\b|平均|累计|增幅|百分|预测/i.test(
      request,
    )
  )
    return;
  const text = request.toLowerCase();
  const values: number[] = [];
  let cursor = 0;
  for (const label of labels) {
    if (
      typeof label !== "string" ||
      !/^[\p{L}][\p{L} ._-]{0,63}$/u.test(label.trim())
    )
      return;
    const key = label.trim().toLowerCase();
    let at = text.indexOf(key, cursor);
    if (cursor === 0)
      while (
        at >= 0 &&
        (/[\p{L}\d]$/u.test(text.slice(0, at)) ||
          !/^(?:\s*[:=：]\s*|\s+)-?\d/.test(text.slice(at + key.length)))
      )
        at = text.indexOf(key, at + key.length);
    if (
      at < 0 ||
      (cursor === 0
        ? /[\d%]|\p{L}$/u.test(text.slice(0, at))
        : !/^\s*[,;，、]\s*$/u.test(text.slice(cursor, at)))
    )
      return;
    const start = at + key.length;
    const hit =
      /^(?:\s*[:=：]\s*|\s+)(-?(?:0|[1-9]\d*)(?:\.\d+)?)(?![\d\p{L}])/u.exec(
        text.slice(start),
      );
    if (!hit) return;
    const n = Number(hit[1]);
    if (
      !Number.isFinite(n) ||
      Math.abs(n) > Number.MAX_SAFE_INTEGER ||
      hit[1].replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "") !== String(n)
    )
      return;
    values.push(n);
    cursor = start + hit[0].length;
  }
  if (
    new Set(labels.map((l) => l.trim().toLowerCase())).size !== labels.length ||
    /[\d%]|\.\d|^\s*[,;，、]/.test(text.slice(cursor))
  )
    return;
  const category = chart.props.yLabel || "Value";
  return { ...chart, children: [make("Series", { category, values })] };
}

export function recoverRequest(
  tree: Child[],
  request: string,
  allowed?: ReadonlySet<string>,
): { tree: Child[]; repair: Repair } | undefined {
  if (!request || request.length > 8000 || excluded.test(request)) return;
  const nodes = tree.filter(
    (n): n is VNode => typeof n !== "string" && n.type !== "markdown",
  );
  const chart = nodes[0];
  let result: Child[];
  let repair: Repair;
  if (
    !nodes.length &&
    tree.length === 1 &&
    typeof tree[0] !== "string" &&
    tree[0].type === "markdown"
  ) {
    const choices = options(tree[0].children.join(""), request);
    if (!choices) return;
    result = choices;
    const index = choices.findIndex((n) => n.type !== "markdown");
    repair = {
      code: "request-options",
      component: choices[index].type,
      field: "children",
      before: "Markdown list",
      after: choices[index].children.length + " choices",
      path: [index],
    };
  } else if (
    nodes.length === 1 &&
    catalog.get(chart.type)?.chartData === "series"
  ) {
    const completed = series(chart, request);
    if (!completed) return;
    result = tree.map((n) => (n === chart ? completed : n));
    repair = {
      code: "request-series",
      component: chart.type,
      field: "children",
      before: "Missing series",
      after: "Matched labels and numbers from request",
      path: [tree.indexOf(chart)],
    };
  } else return;
  function verify(n: Child) {
    if (typeof n === "string" || n.type === "markdown") return;
    const entry = catalog.get(n.type);
    if (!entry?.display || entry.internal || (allowed && !allowed.has(n.type)))
      throw Error("Unavailable component");
    validateNode(entry, n);
    n.children.forEach(verify);
  }
  try {
    result.forEach(verify);
  } catch {
    return;
  }
  return { tree: result, repair };
}
