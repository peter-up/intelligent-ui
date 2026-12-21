import { MAX_SOURCE_LENGTH, type Child, type VNode } from "../types";
import { catalog, type ComponentEntry } from "./define";
import { resolveChildren } from "./children";

type Props = VNode["props"];
export interface ExpansionPolicy {
  allowed?: ReadonlySet<string>;
  display?: boolean;
  partial?: boolean;
  add?: (depth: number) => void;
}
function invalid(): never {
  throw Error("Invalid or conflicting component shorthand");
}
const own = (obj: Props, key: string) => Object.hasOwn(obj, key);
function list(value: unknown): unknown[] {
  if (!Array.isArray(value) || !value.length || value.length > 4500) invalid();
  return value;
}
function object(value: unknown): Props {
  if (!value || typeof value !== "object" || Array.isArray(value)) invalid();
  return value as Props;
}
function label(value: unknown): string {
  if (typeof value !== "string" || !value.trim()) invalid();
  return value;
}
function scalar(v: unknown) {
  return (
    v === null ||
    typeof v === "string" ||
    typeof v === "boolean" ||
    (typeof v === "number" && Number.isFinite(v))
  );
}
function vector(v: unknown, length: number) {
  const values = list(v);
  if (
    values.length !== length ||
    !values.every((n) => typeof n === "number" && Number.isFinite(n))
  )
    invalid();
  return values;
}

/** Expand literals only. Short forms are valid input syntax, independent of error recovery. */
export function expandShorthand(
  entry: ComponentEntry,
  node: VNode,
  policy: ExpansionPolicy = {},
): VNode {
  const rule = entry.shorthand,
    child = entry.children;
  const p = node.props,
    kids = node.children;
  if (
    child.kind === "text" &&
    child.prop &&
    !child.recoveryOnly &&
    kids.length &&
    !own(p, child.prop)
  ) {
    if (!kids.every((c) => typeof c === "string")) invalid();
    return {
      ...node,
      props: { ...p, [child.prop]: label(kids.join("").trim()) },
      children: [],
    };
  }
  if (!rule) return node;
  let generated = 0;
  function make(
    type: string,
    props: Props,
    children: Child[] = [],
    depth = 1,
  ): VNode {
    if (++generated > 4500) throw Error("Too many components");
    policy.add?.(depth);
    const contract = catalog.get(type);
    if (
      !contract ||
      contract.internal ||
      (policy.display && !contract.display) ||
      (policy.allowed && !policy.allowed.has(type))
    )
      throw Error("Component not enabled: " + type);
    for (const key of Object.keys(props)) {
      if (
        !Object.hasOwn(contract.props.shape, key) ||
        /^on/i.test(key) ||
        [
          "children",
          "constructor",
          "prototype",
          "__proto__",
          "key",
          "bind",
        ].includes(key)
      )
        invalid();
    }
    if (
      !contract.props.safeParse(props).success ||
      resolveChildren(contract.children, children).issue
    )
      invalid();
    return { type, props, children, events: {} };
  }
  function result(children: Child[], omit: string[], extra: Props = {}): VNode {
    const props = { ...p, ...extra };
    for (const k of omit) delete props[k];
    return { ...node, props, children };
  }
  switch (rule.kind) {
    case "items": {
      if (!own(p, rule.prop)) return node;
      if (kids.length) invalid();
      const seen = new Set<string>();
      const children = list(p[rule.prop]).map((value) => {
        let props: Props;
        if (typeof value === "string" && rule.stringFields?.length)
          props = Object.fromEntries(
            rule.stringFields.map((k) => [k, label(value)]),
          );
        else if (Array.isArray(value)) {
          if (value.length !== rule.fields.length) invalid();
          props = Object.fromEntries(rule.fields.map((k, i) => [k, value[i]]));
        } else {
          props = object(value);
          if (Object.keys(props).some((k) => !rule.fields.includes(k)))
            invalid();
        }
        if (rule.uniqueBy) {
          const id = label(props[rule.uniqueBy]);
          if (seen.has(id)) invalid();
          seen.add(id);
        }
        return make(rule.item, props);
      });
      return result(children, [rule.prop]);
    }
    case "table": {
      if (!own(p, "columns") && !own(p, "rows")) return node;
      if (kids.length) invalid();
      const columns = list(p.columns),
        rows = list(p.rows);
      if (rows.length * columns.length > MAX_SOURCE_LENGTH) invalid();
      const data = columns.map(() => [] as unknown[]);
      for (const r of rows) {
        if (
          !Array.isArray(r) ||
          r.length !== columns.length ||
          !r.every(scalar)
        )
          invalid();
        r.forEach((value, i) => data[i].push(value));
      }
      return result(
        columns.map((c, i) => {
          const col = typeof c === "string" ? { label: c } : object(c);
          if (Object.keys(col).some((k) => k !== "label" && k !== "type"))
            invalid();
          label(col.label);
          return make(rule.column, { ...col, data: data[i] });
        }),
        ["columns", "rows"],
      );
    }
    case "chart": {
      const inputs = ["series", "data", "values"].filter((k) => own(p, k));
      if (!inputs.length) return node;
      if (kids.length || inputs.length !== 1) invalid();
      const key = inputs[0];
      let labels: unknown[], series: Props[];
      if (key === "data") {
        if (own(p, "labels")) invalid();
        const values: unknown[] = [];
        labels = list(p.data).map((item) => {
          const row = object(item);
          if (Object.keys(row).some((k) => k !== "label" && k !== "value"))
            invalid();
          values.push(row.value);
          return label(row.label);
        });
        series = [{ category: p.category ?? p.yLabel ?? "value", values }];
      } else {
        labels = list(p.labels);
        if (key === "values")
          series = [
            { category: p.category ?? p.yLabel ?? "value", values: p.values },
          ];
        else {
          if (own(p, "category")) invalid();
          series = Array.isArray(p.series)
            ? list(p.series).map(object)
            : Object.entries(object(p.series)).map(([category, values]) => ({
                category,
                values,
              }));
        }
      }
      if (
        !series.length ||
        series.length > 4500 ||
        labels.length * series.length > MAX_SOURCE_LENGTH
      )
        invalid();
      const names = new Set<string>();
      return result(
        series.map((s) => {
          const category = label(s.category);
          if (
            names.has(category) ||
            Object.keys(s).some((k) => k !== "category" && k !== "values")
          )
            invalid();
          names.add(category);
          return make(rule.series, {
            category,
            values: vector(s.values, labels.length),
          });
        }),
        [key, "category"],
        { labels },
      );
    }
    case "form": {
      const submit = own(p, "submit");
      const inline = kids.some(
        (c) =>
          typeof c !== "string" &&
          rule.inputs.includes(c.type) &&
          own(c.props, "label"),
      );
      if (!submit && !inline) return node;
      if (
        submit &&
        kids.some(
          (c) =>
            typeof c !== "string" &&
            (c.type === rule.group || c.type === rule.button),
        )
      )
        invalid();
      const children = kids.map((c) => {
        if (
          typeof c === "string" ||
          !rule.inputs.includes(c.type) ||
          !own(c.props, "label")
        )
          return c;
        const { label: caption, hint, ...props } = c.props;
        const field = make(
          rule.field,
          { label: label(caption), ...(hint !== undefined ? { hint } : {}) },
          [{ ...c, props }],
        );
        if (own(props, "key")) field.props.key = props.key;
        return field;
      });
      if (submit && !policy.partial)
        children.push(
          make(rule.group, {}, [
            make(rule.button, { label: label(p.submit) }, [], 2),
          ]),
        );
      return result(children, ["submit"]);
    }
  }
}
