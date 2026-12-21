import { parseOpen, parseA2 } from "./native";
import {
  createSpecStreamCompiler,
  resolveElementProps,
  getByPath,
  evaluateVisibility,
  type Spec,
  type PropResolutionContext,
} from "@json-render/core";
import { StreamingParser, type ASTNode } from "@mdocui/core";
import { parseDisplay } from "@intelligent-ui/react/display";
import type { Child } from "@intelligent-ui/react/protocol";
import { evaluate } from "../../third_party/generative-ui-bench/protocols/jsonrender/validator";
import { schemas, names, slots, type Brief, type Format } from "./catalog";
import { renderScreen } from "./screen";
export type Node = {
  type: string;
  props: Record<string, unknown>;
  children: Node[];
};
const must = (valid: unknown, reason: string) => {
  if (!valid) throw Error(reason);
};
function convert(n: Child | ASTNode): Node | null {
  if (
    typeof n === "string" ||
    ("content" in n && n.type === "prose") ||
    n.type === "markdown"
  ) {
    const value =
      typeof n === "string" ? n : "content" in n ? n.content : "prose";
    must(!value.trim(), "extra-prose");
    return null;
  }
  if (!("props" in n)) throw Error("unknown-type");
  const type = "name" in n ? n.name : n.type;
  return {
    type,
    props: n.props,
    children: n.children.map(convert).filter((c) => c !== null),
  };
}
function readTree(f: Format, text: string): Node {
  const nodes: Node[] = [];
  if (f === "display") {
    for (const n of parseDisplay(text, false, { components: names })) {
      const item = convert(n);
      if (item) nodes.push(item);
    }
  } else {
    const p = new StreamingParser({ knownTags: new Set(names) });
    p.write(text);
    p.flush();
    const err = p.getMeta().errors[0];
    if (err) throw Error("tag-" + err.code);
    for (const n of p.getNodes()) {
      const item = convert(n);
      if (item) nodes.push(item);
    }
  }
  must(nodes.length === 1, "root-count");
  return nodes[0];
}
function readSpec(text: string): Node {
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.startsWith("{") && l.endsWith("}"));
  must(lines.length > 0, "patches");
  const compiler = createSpecStreamCompiler<Spec>();
  for (const line of lines) {
    const op = JSON.parse(line, (k, v) => {
      must(!["constructor", "prototype", "__proto__"].includes(k), "reserved");
      return v;
    });
    must(
      ["add", "remove", "replace"].includes(op.op) &&
        typeof op.path === "string" &&
        /^\/(root|elements|state)(\/|$)/.test(op.path),
      "path",
    );
    for (const segment of op.path.split("/")) {
      must(
        !["constructor", "prototype", "__proto__"].includes(segment) &&
          (!/^\d+$/.test(segment) || Number(segment) < 10000),
        "path",
      );
    }
    compiler.push(line + "\n");
  }
  const spec = compiler.getResult();
  must(typeof spec.root === "string" && spec.elements, "root");
  const stateModel = spec.state ?? {};
  const reached = new Set<string>(),
    ancestors = new Set<string>();
  let count = 0;
  function visit(id: string, ctx: PropResolutionContext): Node[] {
    must(++count <= 4500 && ancestors.size < 70, "tree-budget");
    must(
      typeof id === "string" &&
        Object.hasOwn(spec.elements, id) &&
        !ancestors.has(id),
      "reference-graph",
    );
    const el = spec.elements[id];
    must(el && schemas.has(el.type), "unknown-type");
    reached.add(id);
    ancestors.add(id);
    const props = resolveElementProps(el.props ?? {}, ctx);
    const ids: string[] = [...(el.children ?? [])];
    for (const [k] of slots(el.type)) {
      const value = props[k];
      if (value == null) continue;
      ids.push(...(Array.isArray(value) ? value : [value]));
      delete props[k];
    }
    const descend = (scope: PropResolutionContext) =>
      ids.flatMap((x) => visit(x, scope));
    let children: Node[];
    if (el.repeat) {
      const values = getByPath(stateModel, el.repeat.statePath as string);
      must(Array.isArray(values) && values.length <= 1000, "repeat");
      children = (values as unknown[]).flatMap((repeatItem, repeatIndex) =>
        descend({ ...ctx, repeatItem, repeatIndex }),
      );
    } else children = descend(ctx);
    ancestors.delete(id);
    return evaluateVisibility(el.visible, ctx)
      ? [{ type: el.type, props, children }]
      : [];
  }
  const nodes = visit(spec.root, { stateModel });
  must(reached.size === Object.keys(spec.elements).length, "orphan");
  must(nodes.length === 1, "invisible");
  const verdict = evaluate(text);
  must(verdict.complete, "json-" + (verdict.errs[0]?.cls ?? "invalid"));
  return nodes[0];
}
function checkNode(n: Node): void {
  const schema = schemas.get(n.type);
  must(schema, "unknown-type");
  const parsed = schema!.safeParse(n.props);
  if (!parsed.success)
    throw Error(
      "props:" + n.type + "." + String(parsed.error.issues[0]?.path[0]),
    );
  n.props = parsed.data;
  const slotsForType = slots(n.type);
  if (!slotsForType.length) must(!n.children.length, "unexpected-children");
  if (slotsForType.some(([, p]) => p.req))
    must(n.children.length, "missing-children");
  if (slotsForType.length === 1 && slotsForType[0][1].t === "ref")
    must(n.children.length === 1, "single-slot");
  if (n.type === "Form")
    must(
      n.children.some((c) => c.type === "Buttons") &&
        n.children.some((c) => c.type !== "Buttons"),
      "form-slots",
    );
  n.children.forEach(checkNode);
}
export function flatten(n: Node): Node[] {
  return [n, ...n.children.flatMap(flatten)];
}
const controls = new Set(
  "Form Buttons Button Input TextArea Select DatePicker Slider CheckBoxGroup RadioGroup SwitchGroup PaginationBlock CalendarBlock DialogBlock DrawerBlock AlertDialogBlock FollowUpItem Tabs".split(
    " ",
  ),
);
function assertions(brief: Brief, nodes: Node[]) {
  const checks: string[] = [];
  const check = (ok: unknown, name: string) => {
    if (!ok) checks.push(name);
  };
  check(nodes.length >= brief.reqs, "coverage-floor");
  const actions = nodes.filter(
    (n) =>
      controls.has(n.type) ||
      n.props.actionLabel ||
      /\[[^\]]+\]\((?:https?:|mailto:)/.test(
        String(n.props.textMarkdown ?? n.props.text),
      ),
  );
  if (/a way to|can vote/.test(brief.prompt))
    check(actions.length, "missing-control");
  if (brief.name === "b1-poll")
    check(
      nodes.filter((n) =>
        [
          "Button",
          "RadioItem",
          "SelectItem",
          "CheckBoxItem",
          "FollowUpItem",
        ].includes(n.type),
      ).length >= 3,
      "poll-options",
    );
  if (["b1-newsletter", "b2-job", "b2-event"].includes(brief.name))
    check(
      nodes.some(
        (n) =>
          n.type === "Input" && /email|e-mail/i.test(JSON.stringify(n.props)),
      ) ||
        nodes.some(
          (n) =>
            n.type === "FormControl" &&
            /email|e-mail/i.test(String(n.props.label)),
        ),
      "email-field",
    );
  for (const n of nodes) {
    const p = n.props;
    if (n.type === "Table") {
      const sizes = n.children.map((c) =>
        Array.isArray(c.props.data) ? c.props.data.length : 0,
      );
      check(sizes[0] && new Set(sizes).size === 1, "table-columns");
    }
    if (Array.isArray(p.labels)) {
      const length = p.labels.length;
      const sets = p.values
        ? [p.values]
        : n.children.map((c) => c.props.values);
      check(
        p.labels.length &&
          sets.length &&
          sets.every((s) => Array.isArray(s) && s.length === length),
        "chart-series",
      );
    }
    if (n.type === "Button") check(String(p.label).trim(), "button-label");
    if (n.type === "Slider")
      check(Number(p.min) < Number(p.max), "slider-range");
  }
  return [...new Set(checks)];
}
export function judgeStructure(brief: Brief, format: Format, source: string) {
  try {
    const root =
      format === "json-render"
        ? readSpec(source)
        : format === "openui"
          ? parseOpen(source)
          : format === "a2ui"
            ? parseA2(source)
            : readTree(format, source);
    checkNode(root);
    const nodes = flatten(root);
    const issues = assertions(brief, nodes);
    const html = renderScreen(root);
    if (!html.trim()) issues.push("blank");
    return {
      schema: true,
      assertions: !issues.length,
      issues,
      count: nodes.length,
      root,
    };
  } catch (error) {
    let reason = (error as Error).message ?? "invalid";
    if (error instanceof SyntaxError) reason = "malformed-syntax";
    if (format === "display" && /has invalid prop/.test(reason))
      reason = "props:" + reason.split(" ")[0] + "." + reason.split(" ").at(-1);
    if (reason.includes("Unsupported display tag")) reason = "unknown-type";
    if (/closing tag|Unclosed tag|Incomplete tag/.test(reason))
      reason = "tag-syntax";
    if (!/^[\w.:/-]{1,70}$/.test(reason))
      reason = format === "display" ? "display-syntax/schema" : "invalid";
    return {
      schema: false,
      assertions: false,
      issues: [reason],
      count: 0,
      root: null,
    };
  }
}
