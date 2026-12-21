import type { Child, Frame, VNode, Update, Edit } from "./types";
const same = (a: unknown, b: unknown) =>
  a === b || JSON.stringify(a) === JSON.stringify(b);
export const nodeKey = (c: Child, i: number) =>
  typeof c === "object" && c.props.key != null
    ? "$" + String(c.props.key)
    : "#" + i;
export function diff(prev: Frame | undefined, next: Frame): Update {
  const edits: Edit[] = [];
  function visit(a: Child[], b: Child[], path: number[]) {
    const index = new Map(a.map((x, i) => [nodeKey(x, i), i]));
    const order = b.map((x, i) => index.get(nodeKey(x, i)) ?? { insert: x });
    if (new Set(b.map(nodeKey)).size !== b.length)
      throw Error("Duplicate sibling key");
    if (
      b.length > a.length &&
      order.every((v, i) => (i < a.length ? v === i : typeof v !== "number"))
    )
      edits.push({ kind: "append", path, items: b.slice(a.length) });
    else if (a.length !== b.length || order.some((v, i) => i !== v))
      edits.push({ kind: "order", path, items: order });
    order.forEach((old, i) => {
      if (typeof old !== "number" || a[old] === b[i]) return;
      const x = a[old],
        y = b[i],
        at = [...path, i];
      if (typeof x === "string" || typeof y === "string" || x.type !== y.type) {
        if (x !== y) edits.push({ kind: "set", path: at, value: y });
      } else {
        if (!same(x.props, y.props) || !same(x.events, y.events))
          edits.push({
            kind: "props",
            path: at,
            props: y.props,
            events: y.events,
          });
        visit(x.children, y.children, at);
      }
    });
  }
  visit(prev?.tree ?? [], next.tree, []);
  return {
    base: prev?.revision ?? 0,
    revision: next.revision,
    edits,
    state: same(prev?.state, next.state) ? undefined : next.state,
    copy: next.copy,
  };
}
export function applyUpdate(prev: Frame | undefined, u: Update): Frame {
  if (u.base !== (prev?.revision ?? 0) || u.revision !== u.base + 1)
    throw Error("Nonconsecutive UI revision");
  const tree = prev?.tree.slice() ?? [];
  const owned = new WeakSet<VNode>();
  for (const op of u.edits) {
    let list = tree;
    for (const i of op.path.slice(
      0,
      op.kind === "order" || op.kind === "append" ? op.path.length : -1,
    )) {
      let item = list[i];
      if (!item || typeof item === "string") throw Error("Invalid patch path");
      if (!owned.has(item)) {
        item = list[i] = { ...item, children: item.children.slice() };
        owned.add(item);
      }
      list = item.children;
    }
    const i = op.path.at(-1)!;
    if (op.kind === "append") {
      if (op.items.length + list.length > 4500)
        throw Error("Too many components");
      list.push(...op.items);
    } else if (op.kind === "order") {
      const moves = op.items.filter((x) => typeof x === "number");
      if (new Set(moves).size !== moves.length)
        throw Error("Duplicate move target");
      const children = op.items.map((j) =>
        typeof j === "number" ? list[j] : j.insert,
      );
      if (children.some((c) => c === undefined))
        throw Error("Invalid move target");
      list.splice(0, list.length, ...children);
    } else if (op.kind === "set") {
      if (!Number.isInteger(i) || i < 0 || i >= list.length)
        throw Error("Invalid patch path");
      list[i] = op.value;
    } else {
      const item = list[i];
      if (!item || typeof item === "string")
        throw Error("Invalid property patch target");
      list[i] = { ...item, props: op.props, events: op.events };
    }
  }
  return {
    tree,
    revision: u.revision,
    state: u.state ?? prev?.state ?? {},
    ...(u.copy === undefined ? {} : { copy: u.copy }),
  };
}

export function controls(frame: Frame) {
  const map = new Map<string, string>();
  function walk(tree: Child[]) {
    for (const n of tree)
      if (typeof n === "object") {
        if (!n.props.disabled)
          for (const token of Object.values(n.events)) {
            map.set(
              token,
              JSON.stringify([
                n.type,
                n.props.key,
                n.props.label,
                n.props.bind,
                n.props.options,
                n.children.filter((c) => typeof c === "string"),
              ]),
            );
          }
        walk(n.children);
      }
  }
  walk(frame.tree);
  return map;
}
