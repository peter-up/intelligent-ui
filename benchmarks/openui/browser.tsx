import Markdown from "react-markdown";
import gfm from "remark-gfm";
import { renderNative } from "./native";
import { Component, createElement, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import {
  createSpecStreamCompiler,
  autoFixSpec,
  type Spec,
  resolveElementProps,
} from "@json-render/core";
import {
  Renderer as JsonRenderer,
  JSONUIProvider,
  type ComponentRegistry,
} from "@json-render/react";
import { StreamingParser, type ASTNode } from "@mdocui/core";
import { Renderer as Renderer092, type MdocComponent } from "@mdocui/react";
import { StreamingParser as Parser013 } from "mdocui-core-013";
import { Renderer as Renderer013 } from "mdocui-react-013";
import { z } from "zod";
import {
  Display,
  UIProvider,
  type HostViews,
} from "@intelligent-ui/react/display";
import {
  catalog,
  standardContracts,
  standardNames,
  standardSlots,
  isStandard,
  type StandardName,
  type VNode,
  type Repair,
} from "@intelligent-ui/react/protocol";
import {
  ShadcnProvider,
  shadcnViews,
  type UIAction,
} from "@intelligent-ui/react/shadcn";
import "@intelligent-ui/react/styles.css";
import type { Format } from "./catalog";

import archivedRules from "../archive/display-rules-v1.json";
import archivedV2 from "../archive/display-rules-v2.json";
// Archive replays run in their own isolated page. Pin the declarative rule
// set before the first render so historical scores remain reproducible.
import { Prose } from "../../packages/react/src/renderer/Prose";
const v1 = new URLSearchParams(location.search).get("benchmark") === "1";
let adapterFixes: string[] = [];
const snapshot = new URLSearchParams(location.search).get("snapshot");
const archive = snapshot === "v1" || snapshot === "v2";
const priorProse: HostViews = {
  markdown: ({ text }) => (
    <div className="prose">
      <Markdown
        remarkPlugins={[gfm]}
        skipHtml
        components={{
          img: ({ alt }) => <span>{alt}</span>,
          a: ({ href, children }) => (
            <a
              href={href?.startsWith("https://") ? href : undefined}
              rel="noreferrer"
              target="_blank"
            >
              {children}
            </a>
          ),
        }}
      >
        {text}
      </Markdown>
    </div>
  ),
};
const historicalViews: HostViews = {
  ...priorProse,
  CardHeader: ({ DefaultView, ...props }) => (
    <DefaultView {...props} children={null} />
  ),
};
// Archived runs predate recovery of omitted brackets and root-level series.
if (snapshot === "release") {
  const series = catalog.get("Series")!;
  series.normalize = { ...series.normalize, seriesData: false };
}
if (archive || snapshot === "v3") {
  for (const name of standardNames) catalog.get(name)!.chartData = undefined;
}
if (archive) {
  for (const name of standardNames) {
    const entry = catalog.get(name)!;
    entry.shorthand = undefined;
    entry.children = { kind: "content" };
    entry.normalize = (snapshot === "v1" ? archivedRules : archivedV2)[name];
  }
}
const element = document.getElementById("view")!;
let repairs: readonly Repair[] = [];
let messages: string[] = [],
  actions: UIAction[] = [];
const root = createRoot(element, {
  onCaughtError: () => messages.push("boundary"),
  onUncaughtError: () => messages.push("react"),
});
const names = new Set<string>(standardNames);
class Boundary extends Component<{ children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <div role="alert">Render error</div>
    ) : (
      this.props.children
    );
  }
}

// Native adapters own parsing, prop resolution, visibility and child traversal.
// All three use the same shadcn components. Supply child data for table columns,
// chart series and tabs that need to inspect the complete set of children.
function view(
  name: StandardName,
  props: Record<string, unknown>,
  children: ReactNode,
  parts: VNode[],
) {
  return createElement(shadcnViews[name], {
    name,
    props,
    children: archive && name === "CardHeader" ? null : children,
    parts,
    text: "",
    emit: () => {},
    bound: () => false,
  });
}
const mdComponents: MdocComponent[] = standardContracts.map((entry) => {
  const name = entry.name as StandardName;
  return {
    definition: {
      name,
      description: entry.description,
      children: standardSlots(name).length ? "any" : "none",
      props: entry.props.extend({ benchParts: z.unknown().optional() }),
    },
    render: ({ props, children }) =>
      view(name, props, children, props.benchParts as VNode[]),
  };
});
// Archived runs keep the original parser, renderer and options.
const replay = new URLSearchParams(location.search).get("mdocui");
const updated = replay === "version" || replay === "void";
const MdocRenderer = updated ? Renderer013 : Renderer092;
const voidTags = new Set(
  mdComponents
    .filter((c) => c.definition.children === "none")
    .map((c) => c.definition.name),
);
function mdoc(text: string) {
  const parser = updated
    ? new Parser013({
        knownTags: names,
        ...(replay === "void" ? { voidTags } : {}),
      })
    : new StreamingParser({ knownTags: names });
  parser.write(text);
  parser.flush();
  const nodes = parser.getNodes();
  if (v1)
    for (const issue of parser.getMeta().errors)
      messages.push("mdoc:" + issue.code);
  function annotate(list: ASTNode[]): VNode[] {
    return list.flatMap((n) => {
      if (n.type === "prose") return [];
      const parts = annotate(n.children);
      const props = n.props;
      n.props = { ...props, benchParts: parts };
      return [{ type: n.name, props, children: parts, events: {} }];
    });
  }
  annotate(nodes);
  return (
    <MdocRenderer
      components={mdComponents}
      nodes={nodes}
      renderProse={
        v1 ? (text, key) => <Prose key={key}>{text}</Prose> : undefined
      }
      onError={() => messages.push("mdoc-view")}
    />
  );
}
function jsonRender(text: string) {
  const compiler = createSpecStreamCompiler<Spec>();
  for (const line of text.split("\n")) {
    const s = line.trim();
    if (!s.startsWith("{") || !s.endsWith("}")) continue;
    let op;
    try {
      op = JSON.parse(s, (k, v) => {
        if (["__proto__", "constructor", "prototype"].includes(k))
          throw Error();
        return v;
      });
    } catch {
      messages.push("bad-json");
      continue;
    }
    if (
      !["add", "remove", "replace"].includes(op.op) ||
      typeof op.path !== "string" ||
      !/^\/(root|state|elements)(\/|$)/.test(op.path) ||
      op.path
        .split("/")
        .some(
          (k: string) =>
            ["__proto__", "constructor", "prototype"].includes(k) ||
            (/^\d+$/.test(k) && Number(k) > 10000),
        )
    ) {
      messages.push("invalid-path");
      continue;
    }
    compiler.push(s + "\n");
  }
  let spec = compiler.getResult();
  if (!spec.root || !spec.elements?.[spec.root]) throw Error("no-root");
  const parts = new Map<string, VNode[]>();
  const ancestry = new Set<string>();
  let count = 0;
  // json-render doesn't know which props of the public benchmark are element
  // references. Register those slots as native child ids, without inventing
  // missing nodes or converting the spec to our runtime tree.
  for (const [id, el] of Object.entries(spec.elements)) {
    if (!el || !isStandard(el.type)) continue;
    const props = { ...el.props };
    const kids = Array.isArray(el.children) ? el.children.slice() : [];
    const fields = standardSlots(el.type);
    if (v1 && el.type === "Form")
      fields.sort(([key]) => (key === "fields" ? -1 : 1));
    for (const [field] of fields) {
      const value = props[field];
      if (value != null) kids.push(...(Array.isArray(value) ? value : [value]));
      delete props[field];
    }
    el.children = kids;
    el.props = { ...props, benchID: id };
  }
  if (v1) {
    const fixed = autoFixSpec(spec);
    spec = fixed.spec;
    adapterFixes.push(
      ...fixed.fixDetails.map(
        (f) => (f.lossy ? "json:lossy:" : "json:") + f.message,
      ),
    );
  }
  function link(id: string): VNode[] {
    if (ancestry.has(id) || ancestry.size > 70 || ++count > 4500)
      throw Error("invalid-graph");
    const el = spec.elements[id];
    if (!el || !isStandard(el.type)) {
      messages.push("missing-reference");
      return [];
    }
    ancestry.add(id);
    const children = (el.children ?? []).flatMap(link);
    ancestry.delete(id);
    parts.set(id, children);
    return [
      {
        type: el.type,
        props: resolveElementProps(el.props, { stateModel: spec.state ?? {} }),
        children,
        events: {},
      },
    ];
  }
  link(spec.root);
  const registry: ComponentRegistry = Object.fromEntries(
    standardNames.map((name) => [
      name,
      ({
        element: el,
        children,
      }: import("@json-render/react").ComponentRenderProps) =>
        view(
          name,
          el.props,
          children,
          parts.get(String(el.props.benchID)) ?? [],
        ),
    ]),
  );
  return (
    <JSONUIProvider registry={registry} initialState={spec.state}>
      <JsonRenderer
        spec={spec}
        registry={registry}
        fallback={() => <span role="alert">Unknown component</span>}
      />
    </JSONUIProvider>
  );
}
const native = renderNative(view, v1 ? (s) => adapterFixes.push(s) : undefined);
let sequence = 0;
function load(format: Format, source: string, request?: string) {
  native.reset();
  adapterFixes = [];
  actions = [];
  messages = [];
  repairs = [];
  let body: ReactNode;
  try {
    body =
      format === "display" ? (
        <Display
          source={source}
          request={snapshot || v1 ? undefined : request}
          components={standardNames}
          onRepairs={(items) => {
            repairs = items;
          }}
          onDiagnostics={(issues) => messages.push(...issues)}
        />
      ) : format === "mdocui" ? (
        mdoc(source)
      ) : format === "openui" ? (
        native.openui(source, () => messages.push("openui"))
      ) : format === "a2ui" ? (
        native.a2ui(source)
      ) : (
        jsonRender(source)
      );
  } catch {
    messages.push("invalid-root");
    body = <span role="alert">Invalid root</span>;
  }
  flushSync(() =>
    root.render(
      <Boundary key={++sequence}>
        <ShadcnProvider
          labelEncoding={snapshot === "v1" ? "literal" : "entities"}
          onAction={(e) => actions.push(e)}
        >
          {format === "display" ? (
            archive || snapshot === "v3" ? (
              <UIProvider views={archive ? historicalViews : priorProse}>
                {body}
              </UIProvider>
            ) : (
              body
            )
          ) : (
            <div className="iui-document">{body}</div>
          )}
        </ShadcnProvider>
      </Boundary>,
    ),
  );
}
const visible = (n: Element) => {
  const r = n.getBoundingClientRect();
  return (
    r.width > 0 && r.height > 0 && getComputedStyle(n).visibility !== "hidden"
  );
};
function inspect() {
  const get = (s: string) =>
    Array.from(element.querySelectorAll<HTMLElement>(s)).filter(visible);
  const content = element.innerText.trim();
  const controls = get(
    'button,input,textarea,select,[role="slider"],[role="radio"],[role="switch"]',
  );
  const charts = get(".iui-chart");
  const issues: string[] = [];
  // Keep the full visible text and record a smaller, renderer-neutral view
  // for comparing chart periods, table fields and row counts across devices.
  let digest = content;
  for (const block of [...charts, ...get("table[data-slot=table]")]) {
    const rows = Array.from(block.querySelectorAll("tbody tr"));
    const headers = Array.from(
      block.querySelectorAll("thead th"),
      (h) => h.textContent,
    );
    const line = (row?: Element) =>
      row
        ? Array.from(row.querySelectorAll("td"), (td) => td.textContent).join(
            "/",
          )
        : "";
    const summary = block.matches("figure")
      ? [block.getAttribute("aria-label"), line(rows[0]), line(rows.at(-1))]
      : [headers.join("/"), line(rows[0])];
    if (block.innerText.trim())
      digest = digest.replace(
        block.innerText,
        () => "[" + rows.length + " " + summary.join(" ") + "]",
      );
  }
  const blocked = get('[role="alert"],.iui-issue,.iui-loading');
  if (
    (!content && !controls.length && !get("img[alt]").length) ||
    blocked.length
  )
    issues.push("empty/error");
  if (
    document.documentElement.scrollWidth > innerWidth + 3 ||
    element.scrollWidth > element.clientWidth + 3
  )
    issues.push("page-overflow");
  if (/\$\{[^}]+\}|\b(?:undefined|NaN)\b|\[object Object\]/.test(content))
    issues.push("placeholder");
  if (
    Array.from(element.querySelectorAll(".iui-chart")).some(
      (n) =>
        !n.closest("[hidden],details:not([open])") &&
        (!visible(n) ||
          !n.querySelector(
            ".recharts-surface .recharts-graphical-item path,.recharts-surface .recharts-symbols,.recharts-surface .recharts-line-curve,.recharts-surface .recharts-area-area,.recharts-surface .recharts-rectangle,.recharts-surface .recharts-sector,.recharts-surface .recharts-polygon",
          )),
    )
  )
    issues.push("chart");
  if (
    get("table[data-slot=table]").some(
      (t) => !t.querySelector("tbody td") || !t.innerText.trim(),
    )
  )
    issues.push("table");
  if (
    get("button").some(
      (b) =>
        !(
          (b as HTMLButtonElement).labels?.length ||
          b.innerText.trim() ||
          b.getAttribute("aria-label") ||
          b.querySelector("svg,img")
        ),
    )
  )
    issues.push("unnamed-action");
  if (
    get("[data-image-placeholder]").length ||
    get("img").some((i) => !(i as HTMLImageElement).naturalWidth)
  )
    issues.push("image");
  if (
    /\{%|%\}|<\/?(?:Card|Form|SelectItem|FormControl|Input|Button|Table)[ >]/.test(
      content,
    )
  )
    issues.push("raw-tag");
  if (
    get("[data-iui-field]").some(
      (n) =>
        !Array.from(
          n.querySelectorAll(
            "input:not([type=hidden]),select,textarea,[role=radio],[role=slider],[role=switch],[role=checkbox]",
          ),
        ).some(visible),
    )
  )
    issues.push("empty-field");
  if (get(".iui-datum").length) issues.push("orphan-data");
  if (get("select").some((n) => (n as HTMLSelectElement).options.length < 2))
    issues.push("no-options");
  const info = controls.map((n) =>
    [
      n.tagName,
      n.getAttribute("role") ?? n.getAttribute("type"),
      n.id
        ? Array.from(element.querySelectorAll("label")).find(
            (x) => x.htmlFor === n.id,
          )?.innerText
        : "",
      n.getAttribute("aria-label"),
      n.getAttribute("name"),
      n.getAttribute("placeholder"),
      n.innerText,
    ]
      .filter(Boolean)
      .join(" "),
  );
  return {
    issues,
    content,
    controls: info,
    digest,
    charts: charts.length,
    tables: get("table[data-slot=table]").length,
    diagnostics: [...messages],
    ...(v1 ? { adapterFixes: [...adapterFixes] } : {}),
    repairs,
    height: document.body.scrollHeight,
  };
}
async function panels() {
  const opened: string[] = [];
  const pause = async () => {
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
  };
  const text = (el: HTMLElement | null) =>
    el
      ? [
          el.innerText,
          ...Array.from(
            el.querySelectorAll<HTMLInputElement>("input,textarea,select"),
            (e) => e.name + "=" + e.value,
          ),
        ]
          .join(" ")
          .trim()
      : "";
  for (const button of Array.from(
    document.querySelectorAll<HTMLButtonElement>(
      "#view button[aria-haspopup=dialog]",
    ),
  ).slice(0, 10)) {
    button.click();
    await pause();
    const panel = document.querySelector<HTMLElement>(
      '[role="dialog"],[role="alertdialog"]',
    );
    opened.push(text(panel));
    document.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );
    await pause();
  }
  for (const button of Array.from(
    document.querySelectorAll<HTMLButtonElement>(
      "#view [role=tab],#view [data-slot=accordion-trigger]",
    ),
  ).slice(0, 18)) {
    if (
      button.getAttribute("aria-selected") === "true" ||
      button.getAttribute("aria-expanded") === "true"
    )
      continue;
    if (button.getAttribute("role") === "tab")
      button.dispatchEvent(
        new MouseEvent("mousedown", { button: 0, bubbles: true }),
      );
    else button.click();
    await pause();
    const target = button.getAttribute("aria-controls");
    opened.push(text(target ? document.getElementById(target) : null));
  }
  return opened;
}
export const bench = {
  load,
  inspect,
  panels,
  actions: () => actions,
  ready: Promise.all([
    import("../../packages/react/src/adapters/shadcn/charts"),
    import("../../packages/react/src/renderer/Prose"),
  ]),
};
Object.assign(window, { bench });
