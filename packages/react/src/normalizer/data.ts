import { catalog } from "../protocol/catalog";
import type { Child, VNode } from "../protocol/types";
import type { NormalizationRules } from "./rules";

type AdjacentRule = NonNullable<NormalizationRules["adjacentData"]>;
function validLeaf(child: Child, type: string): child is VNode {
  return (
    typeof child !== "string" &&
    child.type === type &&
    !child.children.length &&
    !Object.keys(child.events).length &&
    !!catalog.get(type)?.props.safeParse(child.props).success
  );
}

export function matchesSeries(
  labels: unknown,
  values: unknown,
): values is number[] {
  return (
    Array.isArray(labels) &&
    labels.length > 0 &&
    Array.isArray(values) &&
    labels.length === values.length &&
    values.every((v) => typeof v === "number" && Number.isFinite(v))
  );
}

// Only consider an invalid literal on a declared chart series. An exact
// decimal round trip excludes leading zeroes, precision loss and JS syntax.
export function seriesLiteral(raw: string, labels: unknown) {
  if (!Array.isArray(labels) || labels.length < 2 || labels.length > 4500)
    return;
  // A digit group can also be a thousands separator, e.g. 1,234.
  if (/\d,\d{3}(?!\d)/.test(raw)) return;
  const tokens = raw.split(",");
  if (tokens.length !== labels.length) return;
  const values: number[] = [];
  for (const part of tokens) {
    const token = part.trim();
    if (!/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(token)) return;
    const value = Number(token);
    if (
      !Number.isFinite(value) ||
      (Number.isInteger(value) && !Number.isSafeInteger(value)) ||
      String(value) !== token
    )
      return;
    values.push(value);
  }
  return values;
}

// Only consume a contiguous, complete group of otherwise orphaned data.
// Do not extend an existing data series or move controls across fields.
export function nestData(
  nodes: Child[],
  rule: AdjacentRule,
  record: (owner: string, start: number, count: number) => void,
) {
  let result: Child[] | undefined;
  let cursor = 0;
  for (let i = 0; i + 1 < nodes.length; i++) {
    const owner = nodes[i],
      next = nodes[i + 1];
    if (
      typeof owner === "string" ||
      !rule.owners.includes(owner.type) ||
      owner.children.length ||
      typeof next === "string" ||
      next.type !== rule.child
    )
      continue;
    let end = i + 1;
    while (end < nodes.length) {
      const child = nodes[end];
      if (typeof child === "string" || child.type !== rule.child) break;
      end++;
    }
    if (
      rule.kind === "options" &&
      (i !== 0 || end !== nodes.length || Object.hasOwn(owner.props, "options"))
    )
      continue;
    if (
      rule.kind === "series" &&
      ["values", "series", "data"].some((k) => Object.hasOwn(owner.props, k))
    )
      continue;
    if (!catalog.get(owner.type)?.props.safeParse(owner.props).success)
      continue;
    const group = nodes.slice(i + 1, end);
    const keys = new Set<string>(),
      ids = new Set<string>();
    const valid = group.every((item) => {
      if (!validLeaf(item, rule.child)) return false;
      const { key, category, value, values } = item.props;
      if (key != null) {
        if (keys.has(String(key))) return false;
        keys.add(String(key));
      }
      if (rule.kind === "series" && !matchesSeries(owner.props.labels, values))
        return false;
      const id = rule.kind === "series" ? category : value;
      if (typeof id !== "string" || !id.trim() || ids.has(id)) return false;
      ids.add(id);
      return true;
    });
    if (!valid) continue;
    result ??= [];
    for (; cursor < i; cursor++) result.push(nodes[cursor]);
    result.push({ ...owner, children: group });
    record(owner.type, i, group.length);
    cursor = end;
    i = end - 1;
  }
  return result ? result.concat(nodes.slice(cursor)) : nodes;
}

export function singleSeriesValues(node: VNode, childType: string) {
  if (Object.hasOwn(node.props, "values") || node.children.length !== 1) return;
  const series = node.children[0];
  if (!validLeaf(series, childType) || series.props.key !== undefined) return;
  const { values } = series.props;
  if (matchesSeries(node.props.labels, values)) return values;
}
