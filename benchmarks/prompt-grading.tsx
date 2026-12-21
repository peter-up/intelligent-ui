import { isDeepStrictEqual } from "node:util";
import { renderToStaticMarkup } from "react-dom/server";
import { createSpecStreamCompiler, type Spec } from "@json-render/core";
import {
  JSONUIProvider,
  Renderer,
  type ComponentRegistry,
} from "@json-render/react";
import { StreamingParser, type ASTNode } from "@mdocui/core";
import { parseHTML } from "linkedom";
import { Renderer as DisplayRenderer } from "@intelligent-ui/react";
import { parseDisplay } from "@intelligent-ui/react/display";
import { components, jsonComponents, registry } from "./prompt-cases";
import { compare, type Format, type Report } from "./comparison";

type Item = { type: string; props: Record<string, unknown> };
function requireValid(ok: unknown, reason: string): asserts ok {
  if (!ok) throw Error(reason);
}
function tags(format: Format, source: string, rendered: boolean): Item[] {
  if (format === "display") {
    const nodes = parseDisplay(source, false, { components }).filter(
      (n) => typeof n !== "string" && n.type !== "markdown",
    );
    const root = nodes[0];
    requireValid(
      nodes.length === 1 && typeof root !== "string" && root.type === "card",
      "card",
    );
    if (rendered) {
      const html = renderToStaticMarkup(
        <DisplayRenderer
          tree={[root]}
          send={() => {}}
          actions={{ details: () => {} }}
        />,
      );
      const { document } = parseHTML("<html><body>" + html + "</body></html>");
      const card = document.querySelector('[data-d-component="card"]');
      requireValid(
        card && card.firstElementChild?.tagName === "STRONG",
        "title",
      );
      const children = Array.from(card.children).slice(1);
      requireValid(children.length === root.children.length, "child");
      return [
        { type: "card", props: { title: card.firstElementChild.textContent } },
        ...children.map((el, i) => {
          const n = root.children[i];
          requireValid(
            typeof n !== "string" &&
              n.children.every((c) => typeof c === "string"),
            "child",
          );
          if (el.tagName === "BUTTON")
            return {
              type: "button",
              props: {
                action: n.props.action,
                disabled: el.hasAttribute("disabled"),
                label: el.textContent?.trim(),
              },
            };
          requireValid(el.getAttribute("data-d-component") === "stat", "child");
          return {
            type: "stat",
            props: {
              label: el.querySelector("small")?.textContent,
              value: el.querySelector("div")?.textContent,
            },
          };
        }),
      ];
    }
    return [
      root,
      ...root.children.map((n) => {
        requireValid(
          typeof n !== "string" &&
            n.children.every((x) => typeof x === "string"),
          "child",
        );
        const text = n.children.join("").trim();
        return n.type === "button" && text
          ? { type: n.type, props: { ...n.props, label: text } }
          : n;
      }),
    ];
  }
  const parser = new StreamingParser({ knownTags: new Set(components) });
  parser.write(source);
  parser.flush();
  requireValid(!parser.getMeta().errors.length, "tags");
  const roots = parser.getNodes().filter((n) => n.type === "component");
  const root = roots[0];
  requireValid(roots.length === 1 && root.name === "card", "card");
  function fromNode(n: ASTNode): Item {
    requireValid(n.type === "component", "child");
    const parsed = registry.get(n.name)?.props.safeParse(n.props);
    requireValid(parsed?.success, "props");
    return { type: n.name, props: parsed.data };
  }
  return [
    fromNode(root),
    ...root.children
      .filter((n) => n.type !== "prose" || n.content.trim())
      .map(fromNode),
  ];
}

// Only pass bounded data patches to the library. Resolve $state, $item and
// repeat with the official React renderer and inert views, never model code.
function projectJSON(source: string): Item[] {
  const compiler = createSpecStreamCompiler<Spec>();
  for (const line of source.trim().split("\n")) {
    if (!line.trim()) continue;
    const op = JSON.parse(line, (key, value) => {
      requireValid(
        !["constructor", "__proto__", "prototype"].includes(key),
        "key",
      );
      return value;
    });
    requireValid(
      ["add", "replace"].includes(op.op) &&
        typeof op.path === "string" &&
        /^\/(root|elements\/[\p{L}\p{N}_-]+|state(?:\/[^/~]+)*)$/u.test(
          op.path,
        ),
      "patch",
    );
    for (const segment of op.path.split("/"))
      requireValid(
        !["constructor", "__proto__", "prototype"].includes(segment) &&
          (!/^\d+$/.test(segment) || Number(segment) < 2000),
        "path",
      );
    compiler.push(line + "\n");
  }
  const spec = compiler.getResult();
  requireValid(
    spec.root && spec.elements?.[spec.root]?.type === "card",
    "card",
  );
  const root = spec.elements[spec.root];
  const ids = root.children ?? [];
  requireValid(
    Array.isArray(ids) &&
      ids.length <= 50 &&
      new Set(ids).size === ids.length &&
      Object.keys(spec.elements).length === ids.length + 1,
    "children",
  );
  for (const id of ids) {
    const n = spec.elements[id];
    requireValid(
      n &&
        ["stat", "button"].includes(n.type) &&
        !n.children?.length &&
        !n.slots &&
        !n.repeat,
      "child",
    );
  }
  requireValid(!root.slots, "slots");
  const items: Item[] = [];
  const views: ComponentRegistry = {
    card: ({ element, children }) => {
      items.push({
        type: "card",
        props: jsonComponents.card.props.parse(element.props),
      });
      return <>{children}</>;
    },
    stat: ({ element }) => {
      items.push({
        type: "stat",
        props: jsonComponents.stat.props.parse(element.props),
      });
      return null;
    },
    button: ({ element }) => {
      const press = element.on?.press;
      const action = Array.isArray(press)
        ? press.length === 1
          ? press[0].action
          : undefined
        : press?.action;
      items.push({
        type: "button",
        props: {
          ...jsonComponents.button.props.parse(element.props),
          action,
          disabled: element.props.disabled,
        },
      });
      return null;
    },
  };
  renderToStaticMarkup(
    <JSONUIProvider registry={views} initialState={spec.state}>
      <Renderer spec={spec} registry={views} />
    </JSONUIProvider>,
  );
  return items;
}

export function grade(
  format: Format,
  source: string,
  task: Report,
  displayScoring: "rendered" | "legacy" = "rendered",
) {
  let items: Item[];
  try {
    items =
      format === "json-render"
        ? projectJSON(source)
        : tags(format, source, displayScoring === "rendered");
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    return {
      pass: false,
      strict: false,
      reason: [
        "card",
        "tags",
        "child",
        "children",
        "props",
        "patch",
        "path",
        "key",
        "slots",
      ].includes(message)
        ? message
        : "syntax/schema",
    };
  }
  let strict = false;
  try {
    strict = compare(format, source, task, 64).pass;
  } catch {
    /* The legacy fixture scorer accepts only static properties. */
  }
  const [card, ...children] = items;
  let reason = "";
  if (card?.props.title !== task.title) reason = "title";
  else if (children.length !== task.rows.length + Number(!!task.button))
    reason = "count";
  else if (
    !task.rows.every(([label, value], i) => {
      const node = children[i];
      return (
        node.type === "stat" &&
        node.props.label === label &&
        String(node.props.value) + String(node.props.unit ?? "") === value
      );
    })
  )
    reason = "metrics";
  else if (task.button) {
    const b = children.at(-1)!;
    if (
      !isDeepStrictEqual(
        [b.type, b.props.label, b.props.action],
        ["button", task.button, "details"],
      ) ||
      b.props.disabled
    )
      reason = "button";
  }
  return { pass: !reason, strict, reason };
}
