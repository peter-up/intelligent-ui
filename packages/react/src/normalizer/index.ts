import { nestData, singleSeriesValues } from "./data";
import { expandShorthand } from "../protocol/catalog/shorthand";
import { catalog, checkNode } from "../protocol/catalog";
import type { Child, VNode } from "../protocol/types";
import type { Repair, RepairCode } from "./rules";
export type { NormalizationRules, Repair, RepairCode } from "./rules";

export interface NodeContext {
  path: readonly number[];
  parent?: string;
  line?: number;
  column?: number;
  bare?: readonly string[];
  separatedData?: string;
  seriesLiteral?: string;
  group?: string;
}

function own<T>(map: Readonly<Record<string, T>> | undefined, k: string) {
  return map && Object.hasOwn(map, k) ? map[k] : undefined;
}

// The scanner can admit an unquoted identifier only for the exact field and
// value declared by the host. It never resolves identifiers in a JS scope.
export function acceptsBareEnum(type: string, field: string, value: string) {
  return (
    /^[a-zA-Z][\w-]*$/.test(value) &&
    !!own(catalog.get(type)?.normalize?.bareEnums, field)?.includes(value)
  );
}
export function resolveGroup(tag: string, ancestors: readonly string[]) {
  if (catalog.has(tag)) return;
  for (let i = ancestors.length - 1; i >= 0; i--) {
    const type = ancestors[i],
      group = catalog.get(type)?.normalize?.group;
    if (group?.tag === tag) return { type, props: { ...group.props } };
  }
}

const sample = (s: string) => (s.length <= 120 ? s : s.slice(0, 117) + "…");

// Existing custom declarations can opt in. Never round an unsafe integer,
// lose leading zeros or silently change a decimal during the conversion.
function legacyCoercion(
  target: "number" | "string" | undefined,
  value: unknown,
) {
  if (!target) return;
  const n =
    typeof value === "number"
      ? value
      : typeof value === "string"
        ? Number(value)
        : NaN;
  if (
    !Number.isFinite(n) ||
    Object.is(n, -0) ||
    (Number.isInteger(n) && !Number.isSafeInteger(n))
  )
    return;
  if (target === "string" && typeof value === "number") return String(n);
  if (
    target === "number" &&
    typeof value === "string" &&
    String(n) === value &&
    /^-?\d+(?:\.\d+)?$/.test(value)
  )
    return n;
}

/** One post-order step, shared by incremental parsing and whole frames. */
export function normalizeNode(node: VNode, ctx: NodeContext) {
  const { type } = node;
  const entry = catalog.get(type);
  const rules = entry?.normalize;
  const repairs: Repair[] = [];
  if (!entry || !rules) return { nodes: [node], repairs, check: undefined };
  const original = checkNode(entry, node);
  const unchanged = { nodes: [node], repairs: [] as Repair[], check: original };
  const { path, line, column } = ctx;
  function record(
    code: RepairCode,
    field: string,
    before: string,
    after: string,
  ) {
    repairs.push({
      code,
      component: type,
      field,
      path,
      ...(line === undefined ? {} : { line, column }),
      before: sample(before),
      after: sample(after),
    });
  }
  // These are syntax errors already recovered by the scanner, not prop edits.
  if (ctx.separatedData !== undefined)
    record(
      "numeric-separator",
      "data",
      ctx.separatedData,
      JSON.stringify(node.props.data),
    );
  if (ctx.seriesLiteral !== undefined && rules.seriesData)
    record(
      "array-brackets",
      "values",
      ctx.seriesLiteral,
      JSON.stringify(node.props.values),
    );
  if (ctx.group) record("group", "type", ctx.group, type);
  for (const name of ctx.bare ?? []) {
    const value = String(node.props[name]);
    record("bare-enum", name, "{" + value + "}", JSON.stringify(value));
  }
  let props = node.props,
    children = node.children;
  const adjacent = rules.adjacentData;
  if (adjacent && (adjacent.kind === "series" || !original.slotValid)) {
    children = nestData(children, adjacent, (owner, i, count) => {
      record(
        "nest-data",
        "children",
        count +
          " " +
          adjacent.child +
          " sibling(s) after " +
          owner +
          "[" +
          i +
          "]",
        owner + ".children",
      );
    });
  }
  if (
    original.props.success &&
    original.slotValid &&
    children === node.children
  )
    return { ...unchanged, repairs };
  if (!original.props.success) {
    props = { ...node.props };
    if (rules.valuesFromSeries) {
      const values = singleSeriesValues(node, rules.valuesFromSeries);
      if (values) {
        props.values = values;
        children = [];
        record(
          "series-values",
          "values",
          rules.valuesFromSeries + ".values",
          String(values.length) + " data points",
        );
      }
    }
    const failed = new Set(
      original.props.error.issues.flatMap((issue) =>
        issue.path.length === 1 && typeof issue.path[0] === "string"
          ? [issue.path[0]]
          : [],
      ),
    );
    // An unrelated error (including a cross-field refinement) cannot authorize
    // edits to a valid field. An explicit value always outranks an alias.
    for (const k of failed) {
      if (!Object.hasOwn(entry.props.shape, k)) continue;
      const schema = entry.props.shape[k];
      if (!schema || schema.safeParse(props[k]).success) continue;
      if (!Object.hasOwn(props, k)) {
        const aliases = Object.entries(rules.aliases ?? {}).filter(
          ([a, to]) => to === k && Object.hasOwn(node.props, a),
        );
        const text =
          rules.textFromChildren === k &&
          children.every((c) => typeof c === "string")
            ? children.join("").trim()
            : "";
        if (aliases.length + (text ? 1 : 0) !== 1) continue;
        if (text) {
          props[k] = text;
          children = [];
          record("child-text", k, "children", text);
        } else {
          const [from] = aliases[0];
          props[k] = props[from];
          delete props[from];
          record("prop-alias", k, from, k);
        }
        if (schema.safeParse(props[k]).success) continue;
      }
      const v = props[k];
      const change =
        typeof v === "string" ? own(own(rules.enumAliases, k), v) : undefined;
      const fallback = rules.singleChildDefault;
      if (change !== undefined) {
        const value = typeof change === "string" ? change : change.value;
        let after = value;
        if (typeof change !== "string") {
          if (Object.hasOwn(props, change.copyTo) && props[change.copyTo] !== v)
            continue;
          props[change.copyTo] = v;
          after += " · " + change.copyTo + "=" + String(v);
        }
        props[k] = value;
        record("enum-alias", k, String(v), after);
      } else if (
        fallback?.field === k &&
        typeof v === "string" &&
        children.length === 1 &&
        typeof children[0] !== "string" &&
        children[0].type === fallback.child
      ) {
        props[k] = fallback.value;
        record("schema-default", k, v, fallback.value);
      } else {
        const converted = legacyCoercion(own(rules.coerce, k), v);
        if (converted !== undefined) {
          props[k] = converted;
          record("coerce", k, JSON.stringify(v), JSON.stringify(converted));
        }
      }
    }
  }
  // Move complete trailing sibling fields only. Never move a control out of
  // its form, discard ambiguous children, or copy an event handler.
  const lift = rules.liftNested;
  const moved: VNode[] = [];
  if (
    !original.slotValid &&
    lift &&
    ctx.parent &&
    lift.parents.includes(ctx.parent) &&
    children.length > 1
  ) {
    const input = (c: Child) =>
      typeof c !== "string" && lift.inputs.includes(c.type);
    const tail = children.slice(1);
    if (
      input(children[0]) &&
      tail.every(
        (c): c is VNode =>
          typeof c !== "string" &&
          c.type === type &&
          c.children.length === 1 &&
          input(c.children[0]),
      )
    ) {
      children = children.slice(0, 1);
      for (const [i, c] of tail.entries()) {
        moved.push(c);
        record(
          "lift-nested",
          "children",
          type + ".children[" + (i + 1) + "]",
          ctx.parent + " · sibling +" + (i + 1),
        );
      }
    }
  }
  if (!repairs.length) return unchanged;
  const result = { ...node, props, children };
  const check = checkNode(entry, result);
  if (!check.props.success || !check.slotValid) return unchanged;
  return { nodes: [result, ...moved], repairs, check };
}

/** Normalize a data tree without loading a renderer, mutating input or granting capabilities.
 * Hosts must still validate the result against their schemas and allowlist. */
export function normalizeTree(tree: Child[]) {
  const repairs: Repair[] = [];
  let count = 0;
  function visit(nodes: Child[], path: number[], parent?: string): Child[] {
    if (!Array.isArray(nodes) || path.length > 75)
      throw Error("Component tree is too deep");
    const out: Child[] = [];
    for (const [i, node] of nodes.entries()) {
      if (++count > 4500) throw Error("Too many components");
      if (typeof node === "string") {
        out.push(node);
        continue;
      }
      if (
        !node ||
        typeof node.type !== "string" ||
        !node.props ||
        typeof node.props !== "object" ||
        Array.isArray(node.props)
      )
        throw Error("Invalid component");
      const here = [...path, i];
      const children = visit(node.children, here, node.type);
      const visited = children === node.children ? node : { ...node, children };
      const entry = catalog.get(node.type);
      const canonical = entry
        ? expandShorthand(entry, visited, {
            add: (depth) => {
              if (here.length + depth > 75)
                throw Error("Component tree is too deep");
              if (++count > 4500) throw Error("Too many components");
            },
          })
        : visited;
      const result = normalizeNode(canonical, { path: here, parent });
      out.push(...result.nodes);
      for (const repair of result.repairs) repairs.push(repair);
    }
    return out.length === nodes.length && out.every((c, i) => c === nodes[i])
      ? nodes
      : out;
  }
  return { tree: visit(tree, []), repairs };
}

/** Backward-compatible prop-only helper. Prefer normalizeTree for structure and diagnostics. */
export function normalizeProps(
  type: string,
  props: VNode["props"],
  children: Child[] = [],
) {
  return normalizeNode({ type, props, children, events: {} }, { path: [] })
    .nodes[0].props;
}
