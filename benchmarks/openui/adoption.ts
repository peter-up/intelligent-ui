import { catalog, standardNames } from "@intelligent-ui/react/protocol";
import { parseDisplay } from "@intelligent-ui/react/display";
import { Scanner } from "../../packages/react/src/display/scanner";
import { readTag } from "../../packages/react/src/display/attributes";

type Item = {
  name: string;
  line: number;
  column: number;
  attempt: boolean;
  accepted: boolean;
};
type Open = {
  name: string;
  props: Record<string, unknown>;
  start: number;
  item?: Item;
  body: string;
  child: boolean;
};
// Count model-written owner tags, never expanded VNodes. An accepted use
// must reparse as a complete, strict subtree without any recovery.
export function usage(source: string) {
  const stack: Open[] = [],
    items: Item[] = [];
  const starts = [0];
  for (let i = 0; i < source.length; i++)
    if (source[i] === "\n") starts.push(i + 1);
  function close(n: Open, end: number) {
    const it = n.item;
    if (!it) return;
    const def = catalog.get(n.name)!;
    const rule = def.shorthand,
      child = def.children;
    const has = (k: string) => Object.hasOwn(n.props, k);
    if (rule) {
      if (rule.kind === "table") it.attempt = has("columns") || has("rows");
      if (rule.kind === "chart")
        it.attempt = has("series") || has("values") || has("data");
      if (rule.kind === "items") it.attempt = has(rule.prop);
      if (rule.kind === "form") it.attempt ||= has("submit");
    }
    if (
      child.kind === "text" &&
      child.prop &&
      !has(child.prop) &&
      !n.child &&
      n.body.trim()
    )
      it.attempt = true;
    if (!it.attempt) return;
    try {
      const nodes = parseDisplay(source.slice(n.start, end), false, {
        components: standardNames,
      });
      it.accepted =
        nodes.length === 1 &&
        typeof nodes[0] !== "string" &&
        nodes[0].type === n.name;
    } catch {
      /* Keep malformed attempts separate from successful expansion. */
    }
  }
  let damaged = false;
  try {
    new Scanner().write(source, {
      text(value) {
        const parent = stack.at(-1);
        if (parent) parent.body += value;
      },
      broken() {
        damaged = true;
      },
      tag(raw, line, column) {
        const m = /^<(\/?)([A-Za-z][\w-]*)/.exec(raw);
        if (!m) return;
        const name = m[2],
          start = starts[line - 1] + column - 1;
        if (m[1]) {
          const i = stack.findLastIndex((n) => n.name === name);
          if (i < 0) {
            damaged = true;
            return;
          }
          if (i !== stack.length - 1) damaged = true;
          const n = stack[i];
          stack.length = i;
          close(n, start + raw.length);
          return;
        }
        const parent = stack.at(-1);
        if (parent) parent.child = true;
        let props: Record<string, unknown> = {};
        try {
          props = readTag(raw);
        } catch {
          damaged = true;
        }
        const n: Open = { name, start, props, body: "", child: false };
        if (parent?.item) {
          const form = catalog.get(parent.name)?.shorthand;
          if (
            form?.kind === "form" &&
            form.inputs.includes(name) &&
            Object.hasOwn(props, "label")
          )
            parent.item.attempt = true;
        }
        const def = catalog.get(name);
        if (
          def &&
          (def.shorthand ||
            (def.children.kind === "text" &&
              def.children.prop &&
              !def.children.recoveryOnly))
        ) {
          n.item = { name, line, column, attempt: false, accepted: false };
          items.push(n.item);
        }
        if (raw.endsWith("/>")) close(n, start + raw.length);
        else stack.push(n);
      },
    });
  } catch {
    damaged = true;
  }
  return { items, damaged: damaged || stack.length !== 0 };
}
