import type { Child, VNode } from "../types";

/** Serializable. The same declarations work in a worker, on Node and in React. */
export type ChildSlot = {
  accept: readonly string[];
  min?: number;
  max?: number;
  /** A data slot is consumed by its parent rather than mounted as child views. */
  data?: boolean;
};
export type ChildContract =
  | { kind: "content"; deduplicate?: Readonly<Record<string, string>> }
  | { kind: "none" }
  | { kind: "text"; prop?: string; recoveryOnly?: boolean }
  | { kind: "single"; accept: readonly string[]; slot?: string }
  | ({ kind: "collection"; slot?: string } & ChildSlot)
  | { kind: "slots"; slots: Readonly<Record<string, ChildSlot>> };

export type Shorthand =
  | {
      kind: "items";
      prop: string;
      item: string;
      fields: readonly string[];
      stringFields?: readonly string[];
      uniqueBy?: string;
    }
  | { kind: "table"; column: string }
  | { kind: "chart"; series: string }
  | {
      kind: "form";
      field: string;
      inputs: readonly string[];
      group: string;
      button: string;
    };

export type ChildSlots = Readonly<Record<string, readonly VNode[]>>;
export type PromptHint = { text: string; requires?: readonly string[] };
export const content: ChildContract = { kind: "content" };
export const leaf: ChildContract = { kind: "none" };
export function slotsOf(
  rule: ChildContract,
): Readonly<Record<string, ChildSlot>> {
  switch (rule.kind) {
    case "single":
      return {
        [rule.slot ?? "input"]: { accept: rule.accept, min: 1, max: 1 },
      };
    case "collection":
      return { [rule.slot ?? "items"]: rule };
    case "slots":
      return rule.slots;
    default:
      return {};
  }
}
export function checkContract(
  rule: ChildContract,
  shape: Record<string, unknown>,
  short?: Shorthand,
) {
  const valid = (key: string) =>
    /^[A-Za-z][\w-]*$/.test(key) &&
    !["constructor", "prototype", "bind", "key", "children"].includes(key);
  const check = (condition: boolean) => {
    if (!condition) throw Error("Invalid child contract");
  };
  check(
    ["none", "content", "text", "single", "collection", "slots"].includes(
      rule.kind,
    ),
  );
  if (rule.kind === "text" && rule.prop !== undefined)
    check(Object.hasOwn(shape, rule.prop));
  if (rule.kind === "content")
    for (const [tag, propName] of Object.entries(rule.deduplicate ?? {}))
      check(valid(tag) && Object.hasOwn(shape, propName));
  const known = new Set<string>();
  const slots = Object.entries(slotsOf(rule));
  if (rule.kind === "slots") check(slots.length > 0);
  for (const [name, s] of slots) {
    check(valid(name) && Array.isArray(s.accept) && s.accept.length > 0);
    const min = s.min ?? 0,
      max = s.max ?? 4500;
    check(
      Number.isInteger(min) &&
        Number.isInteger(max) &&
        min >= 0 &&
        max >= min &&
        max <= 4500,
    );
    for (const tag of s.accept) {
      check(valid(tag) && !known.has(tag));
      known.add(tag);
    }
  }
  if (!short) return;
  const permit = (name: string) =>
    check(valid(name) && (known.has(name) || rule.kind === "content"));
  const prop = (key: string) =>
    check(valid(key) && !/^on/i.test(key) && !Object.hasOwn(shape, key));
  switch (short.kind) {
    case "items":
      prop(short.prop);
      permit(short.item);
      if (short.uniqueBy !== undefined)
        check(short.fields.includes(short.uniqueBy));
      check(
        short.fields.length > 0 &&
          new Set(short.fields).size === short.fields.length &&
          short.fields.every((k) => valid(k) && !/^on/i.test(k)),
      );
      check(
        !short.stringFields ||
          short.stringFields.every((k) => short.fields.includes(k)),
      );
      break;
    case "chart":
      permit(short.series);
      prop("series");
      prop("category");
      prop("values");
      prop("data");
      check(Object.hasOwn(shape, "labels"));
      break;
    case "table":
      permit(short.column);
      prop("columns");
      prop("rows");
      break;
    case "form":
      prop("submit");
      permit(short.field);
      permit(short.group);
      check(valid(short.button) && short.inputs.every(valid));
      break;
    default:
      throw Error("Invalid shorthand");
  }
}

/** Partition without changing sibling order. Invalid children never become data by accident. */
export function resolveChildren(
  rule: ChildContract,
  children: readonly Child[],
) {
  const slots: Record<string, VNode[]> = Object.create(null);
  const data = new Set<VNode>();
  let issue: string | undefined;
  if (rule.kind === "none" && children.length) issue = "unexpected-children";
  if (rule.kind === "text" && children.some((c) => typeof c !== "string"))
    issue = "text-only";
  if (
    rule.kind === "collection" ||
    rule.kind === "slots" ||
    rule.kind === "single"
  ) {
    const entries = Object.entries(slotsOf(rule));
    for (const [k] of entries) slots[k] = [];
    for (const c of children) {
      if (typeof c === "string") {
        issue = "unexpected-text";
        continue;
      }
      if (c.type === "#error" || c.type === "#loading") continue;
      const slot = entries.find(([, s]) => s.accept.includes(c.type));
      if (!slot) {
        issue = "unexpected-child";
        continue;
      }
      slots[slot[0]].push(c);
      if (slot[1].data) data.add(c);
    }
    for (const [k, s] of entries) {
      if (slots[k].length < (s.min ?? 0) || slots[k].length > (s.max ?? 4500))
        issue = "slot-count";
    }
    if (rule.kind === "single" && issue) issue = "single-slot";
  }
  return { slots: slots as ChildSlots, data, issue };
}
export function describeChildren(
  rule: ChildContract,
  allowed?: ReadonlySet<string>,
) {
  if (rule.kind === "content") return "content";
  if (rule.kind === "none") return "";
  if (rule.kind === "text") return rule.prop ? "text → " + rule.prop : "text";
  return Object.entries(slotsOf(rule))
    .flatMap(([name, s]) => {
      const tags = s.accept.filter((t) => !allowed || allowed.has(t));
      if (!tags.length) return [];
      const range = s.max === 1 ? (s.min === 1 ? "" : "?") : s.min ? "+" : "*";
      return [name + "=" + tags.join("|") + range + (s.data ? " (data)" : "")];
    })
    .join(", ");
}
export function describeShorthand(s: Shorthand, allowed?: ReadonlySet<string>) {
  const active = (...tags: string[]) =>
    !allowed || tags.every((t) => allowed.has(t));
  switch (s.kind) {
    case "items": {
      if (!active(s.item)) return "";
      const sample = s.stringFields?.length
        ? '["A","B"]'
        : JSON.stringify([s.fields.map((k) => k)]);
      return (
        s.prop +
        "={" +
        sample +
        "}" +
        (s.stringFields?.length && s.fields.length > 1
          ? " or [" + s.fields.join(",") + "] pairs"
          : "")
      );
    }
    case "chart":
      return active(s.series) ? 'labels + series={{"Sales":[2,3]}}' : "";
    case "table":
      return active(s.column)
        ? 'columns={["Name","Qty"]} rows={[["Tea",2]]}'
        : "";
    case "form":
      return active(s.field, s.group, s.button) &&
        s.inputs.some((x) => active(x))
        ? 'submit="Save" and direct inputs with label="..."'
        : "";
  }
}
