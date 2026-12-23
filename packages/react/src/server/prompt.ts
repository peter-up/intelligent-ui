import { isStandard, standardNames } from "../protocol/catalog/standard";
import { filteredDisplayExample } from "./display-example";
import { z } from "zod";
import { demoActions, type ActionContract } from "../protocol/actions";
import { jsonState, type StateInjection } from "./state-injection";
import { readFileSync } from "node:fs";
import {
  isBuiltin,
  describeChildren,
  describeShorthand,
  commonProps,
  publicComponents,
} from "../protocol/catalog";
import {
  playgroundExamples,
  promptSignature as signature,
  signature as runtimeSignature,
} from "../protocol/catalog/reference";
import type {
  HistoryEntry,
  PromptVerbosity,
  Snapshot,
  ModelRequest,
  RenderMode,
} from "../protocol";

const system = readFileSync(
  new URL("../../../../prompts/system.md", import.meta.url),
  "utf8",
).trim();
function featured() {
  return publicComponents()
    .filter((entry) => entry.promptExample)
    .map((entry) => ({
      name: entry.name,
      title: entry.promptExample!,
      source: entry.example,
    }));
}
export const promptExamples = featured();

// Same contract as the Playground. Only selected examples are embedded to
// keep prompt size independent of the length of every interactive demo.
export function componentGroups() {
  return playgroundExamples().map(({ name, description, fields, events }) => ({
    tags: [name],
    description,
    fields: fields.map((f) => f.name),
    events: events.map((e) => e.name),
  }));
}
const displayRules = readFileSync(
  new URL("../../../../prompts/display.md", import.meta.url),
  "utf8",
).trim();
export type DisplayActionDescriptions = Readonly<
  Record<string, string | ActionContract>
>;
export interface PromptOptions {
  /** Standard Display defaults to Markdown and UI. Typed opts into precise prop shapes. */
  displayTemplate?:
    "concise" | "mixed" | "typed" | "preferred" | "compatibility";
  components?: readonly string[];
  verbosity?: PromptVerbosity;
}
export interface PromptConfig extends PromptOptions {
  mode?: RenderMode;
  displayActions?: DisplayActionDescriptions;
  stateInjection?: StateInjection;
}

const minimalRules = {
  display: readFileSync(
    new URL("../../../../prompts/minimal-display.md", import.meta.url),
    "utf8",
  ).trim(),
  interactive: readFileSync(
    new URL("../../../../prompts/minimal-interactive.md", import.meta.url),
    "utf8",
  ).trim(),
};
function actionRules(actions: DisplayActionDescriptions, minimal = false) {
  const entries = Object.entries(actions);
  if (!entries.length) return "Display content only. Do not add actions.";
  const lines = entries.map(([name, action]) => {
    if (!/^[a-z][a-z0-9_-]{0,63}$/i.test(name))
      throw Error("Invalid action name " + name);
    if (typeof action === "string")
      return name + " — " + action + " (string value)";
    const { $schema, ...schema } = z.toJSONSchema(action.schema, {
      io: "input",
    });
    if (
      minimal &&
      schema.type === "string" &&
      Object.keys(schema).every((key) =>
        ["type", "minLength", "maxLength"].includes(key),
      )
    ) {
      return (
        name +
        " — " +
        action.description +
        " (value:string[" +
        (schema.minLength ?? 0) +
        ".." +
        (schema.maxLength ?? "") +
        "])"
      );
    }
    return (
      name +
      " — " +
      action.description +
      " · " +
      (schema.type === "string" ? "value" : "params") +
      " " +
      JSON.stringify(schema)
    );
  });
  return [
    minimal
      ? "Place button text inside the tag. Use only the actions below. Do not combine value and params."
      : "Use one or two button tags when helpful. Set action to one of the names below and provide a plain text label. Use either a string value or params={JSON literal} as specified by the action.",
    ...lines,
  ].join("\n");
}
function catalogLines(
  mode: RenderMode,
  options: PromptOptions,
  buttons = true,
) {
  const detail = options.verbosity
    ? options.verbosity === "detailed"
    : mode === "interactive";
  const items = playgroundExamples().filter(
    (item) =>
      (options.components
        ? options.components.includes(item.name)
        : mode === "interactive" || !isStandard(item.name)) &&
      (mode === "interactive" ||
        (item.display && (buttons || !item.displayAction))),
  );
  const syntax = contractInstructions(items, new Set(items.map((i) => i.name)));
  const withSyntax = (body: string) => [body, ...syntax].join("\n");
  if (!items.length) return "Output Markdown only. Do not generate components.";
  if (options.verbosity === "minimal") {
    const grouped = new Map<string, string[]>();
    for (const { name, fields, events, minimalProps, displayAction } of items) {
      const props = fields
        .filter(
          (f) =>
            f.required ||
            (minimalProps
              ? minimalProps.includes(f.name)
              : !commonProps.includes(f.name)),
        )
        .filter(
          (f) =>
            !(
              displayAction &&
              mode === "interactive" &&
              ["action", "params"].includes(f.name)
            ),
        )
        .map((f) =>
          displayAction && f.name === "action"
            ? "action:string"
            : displayAction && f.name === "params"
              ? "params?:JSON"
              : signature(f),
        );
      const attrs = [
        ...props,
        ...(mode === "interactive" ? events.map((e) => e.name) : []),
      ];
      const suffix = attrs.length ? "(" + attrs.join(",") + ")" : "";
      const names = grouped.get(suffix) ?? [];
      names.push(name);
      grouped.set(suffix, names);
    }
    return withSyntax(
      [...grouped]
        .map(([suffix, names]) => names.join(" ") + suffix)
        .join("\n"),
    );
  }
  if (!detail) {
    const groups = new Map<string, string[]>();
    for (const { category, name } of items) {
      const names = groups.get(category) ?? [];
      names.push(name);
      groups.set(category, names);
    }
    return withSyntax(
      [...groups]
        .map(([category, names]) => category + " · " + names.join(" "))
        .join("\n"),
    );
  }
  const lines = items.map(
    ({
      name,
      description,
      displayDescription,
      fields,
      events,
      binding,
      displayAction,
    }) => {
      const interactive = mode === "interactive";
      const props = fields.filter(
        (f) =>
          !(
            interactive &&
            displayAction &&
            ["params", "action"].includes(f.name)
          ) &&
          (isStandard(name) || f.required || !commonProps.includes(f.name)),
      );
      return [
        name,
        "—",
        interactive ? description : (displayDescription ?? description),
        ...props.map(signature),
        ...(interactive ? events.map(signature) : []),
        interactive && binding ? "bind→" + binding.prop : "",
      ]
        .filter(Boolean)
        .join(" ");
    },
  );
  return [
    lines.join("\n"),
    ...syntax,
    "Use these shared props where supported: " +
      commonProps.filter((x) => x !== "bind").join(" "),
  ].join("\n\n");
}

// Generate each distinct rule once. Restricted catalogs never advertise a
// shorthand when the tags that it expands into are not available.
function contractInstructions(
  items: ReturnType<typeof playgroundExamples>,
  names: ReadonlySet<string>,
  brief = false,
) {
  const groups = new Map<string, string[]>();
  const simple: string[] = [];
  for (const item of items) {
    const child = item.children;
    if (
      !brief &&
      !item.prompt &&
      !item.shorthand &&
      child.kind === "collection" &&
      child.accept.length === 1 &&
      !child.slot &&
      !child.data &&
      child.min == null &&
      child.max == null
    ) {
      if (names.has(child.accept[0]))
        simple.push(item.name + ">" + child.accept[0]);
      continue;
    }
    const pref = item.prompt;
    const style =
      pref?.preferred ?? (item.shorthand ? "shorthand" : "composed");
    const ready = pref?.requires?.every((k) => names.has(k)) ?? true;
    const short = item.shorthand
      ? describeShorthand(item.shorthand, names)
      : "";
    const sample =
      ready &&
      pref?.example &&
      (style !== "shorthand" || short) &&
      [...pref.example.matchAll(/<([a-zA-Z][\w-]*)/g)].every((m) =>
        names.has(m[1]),
      )
        ? pref.example
        : "";
    const hint = ready ? pref?.hint : "";
    const nested =
      child.kind === "single" ||
      child.kind === "collection" ||
      child.kind === "slots"
        ? describeChildren(child, names)
        : "";
    const syntax =
      sample ||
      hint ||
      (style === "shorthand"
        ? short
        : style === "props"
          ? ""
          : brief
            ? child.kind === "collection" &&
              child.accept.length === 1 &&
              names.has(child.accept[0])
              ? child.accept[0] + "*"
              : ""
            : nested);
    if (!syntax) continue;
    const tags = groups.get(syntax) ?? [];
    tags.push(item.name);
    groups.set(syntax, tags);
  }
  if (!groups.size) return simple;
  return [
    ...simple,
    "Examples and child groups (* list):",
    ...Array.from(groups, ([syntax, tags]) => tags.join("/") + " → " + syntax),
  ];
}
// Keep the default catalog lean. The model can choose the literal shapes
// it knows. Detailed signatures and the typed preset retain recommendations.
function briefSignature(field: Parameters<typeof runtimeSignature>[0]) {
  return runtimeSignature(field).replace("Array<unknown>", "array");
}

// Every standard tag carries its own required fields. Optional styling and
// prose can be removed independently without dropping the data contract.
function standardDisplayCatalog(
  allowed: readonly string[],
  verbosity: PromptVerbosity,
) {
  const names = new Set(allowed);
  const selected = playgroundExamples().filter(
    (item) => names.has(item.name) && item.display,
  );
  const hints = selected.flatMap((item) =>
    (item.prompt ? [] : (item.hints ?? []))
      .filter((h) => h.requires?.every((k) => names.has(k)) ?? true)
      .map((h) => h.text),
  );
  const rules = [
    "Use & in labels. Props marked ? are optional.",
    ...new Set(hints),
  ];
  const compactRules = contractInstructions(selected, names, true);
  if (verbosity === "detailed")
    return [
      ...rules,
      catalogLines("display", { components: allowed, verbosity }),
    ].join("\n");
  const minimal = verbosity === "minimal";
  const lines = selected.map(({ name, fields, minimalProps, compactProps }) => {
    const attrs = fields
      .filter(
        (f) =>
          f.required ||
          (minimal ? minimalProps : compactProps)?.includes(f.name),
      )
      .map((f) =>
        minimal ? briefSignature(f) : f.name + (f.required ? "" : "?"),
      );
    return attrs.length ? name + "(" + attrs.join(",") + ")" : name;
  });
  return [...rules, ...lines, ...compactRules].join("\n");
}

const mixedDisplay = readFileSync(
  new URL("../../../../prompts/standard-display.md", import.meta.url),
  "utf8",
).trim();

// Keep the A signatures derived from the live catalog. Unlike the preferred
// syntax templates they describe only the original nesting and typed props.
function mixedCatalog(allowed: readonly string[], typed: boolean) {
  const names = new Set(allowed);
  const rules = [
    "Set every required prop on its tag. Quote plain labels directly, using & for an ampersand.",
    ...(names.has("Form") ? ["Give every Form a unique name."] : []),
    ...(names.has("FormControl") ? ["Use one input per FormControl."] : []),
    ...(names.has("Form") && names.has("Buttons")
      ? ["Place Buttons after the fields inside Form."]
      : []),
    ...(names.has("TabItem")
      ? [
          "Give each TabItem visible content. Use a filter control for narrowing results.",
        ]
      : []),
    ...(names.has("Series")
      ? ["Charts with Series need a nested Series with one number per label."]
      : []),
    ...(names.has("Col") && names.has("Table")
      ? ["Nest Col tags in Table with a label and equally sized data arrays."]
      : []),
    ...(names.has("Badge") || names.has("Tag")
      ? ["Use a real control for filters. Badges and tags are static."]
      : []),
    "Props with ? are optional.",
  ];
  const lines = playgroundExamples()
    .filter((x) => x.display && names.has(x.name))
    .map(({ name, fields }) => {
      const attrs = fields
        .filter(
          (f) =>
            f.required ||
            !["size", "variant", "triggerVariant"].includes(f.name),
        )
        .map(typed ? signature : briefSignature);
      return attrs.length ? name + "(" + attrs.join(",") + ")" : name;
    });
  return [...rules, ...lines].join("\n");
}

// Smaller Display catalogs describe only the enabled tags. Reuse the same
// contracts for required fields, optional props and nested component roles.
function conciseCatalog(allowed: readonly string[]) {
  const tags = playgroundExamples().filter(
    (e) => allowed.includes(e.name) && e.display && !e.displayAction,
  );
  if (!tags.length)
    return "Answer in Markdown only. Do not generate components.";
  const names = new Set(tags.map((t) => t.name));
  const lines = tags.map(({ name, fields, minimalProps, children }) => {
    const props = fields
      .filter(
        (f) =>
          f.required ||
          (minimalProps
            ? minimalProps.includes(f.name)
            : !commonProps.includes(f.name)),
      )
      .map(isStandard(name) ? briefSignature : signature);
    const nested =
      children.kind === "collection"
        ? children.accept.filter((k) => names.has(k))
        : [];
    return (
      name +
      (props.length ? "(" + props.join(",") + ")" : "") +
      (nested.length ? " > " + nested.join("|") : "")
    );
  });
  return [
    "Answer in the user's language. Use Markdown for prose, headings, lists and tables. Use only the listed static JSX tags, and only when useful. Quote strings and wrap other JSON literals in braces. No scripts, HTML or handlers. ? marks optional props. > marks nested children.",
    ...lines,
    ...(names.has("Series") ? ["Use one number per chart label."] : []),
    ...(names.has("Card") && names.has("CardHeader")
      ? ['Example: <Card><CardHeader title="Weekly update"/></Card>']
      : []),
  ].join("\n");
}

export function buildDisplayPrompt(
  actions?: DisplayActionDescriptions,
  options: PromptOptions = {},
) {
  if (
    options.displayTemplate === "concise" &&
    options.components &&
    (!actions || options.components.every(isStandard)) &&
    options.verbosity !== "detailed"
  )
    return conciseCatalog(options.components);
  // Supplying a legacy action catalog opts into lowercase button syntax.
  const implicit =
    !options.components &&
    options.displayTemplate !== "compatibility" &&
    actions === undefined;
  const allowed = implicit ? standardNames : options.components;
  if (allowed?.length && allowed.every(isStandard)) {
    const samples =
      allowed.includes("Card") &&
      allowed.includes("Heading") &&
      allowed.includes("TextContent")
        ? '<Card><Heading text="Weekly highlights" level="h2"/><TextContent text="12 tasks completed."/></Card>'
        : filteredDisplayExample(allowed, {});
    const mixed =
      options.displayTemplate !== "preferred" &&
      (!options.verbosity || options.verbosity === "minimal");
    const extensions = implicit
      ? publicComponents()
          .filter((e) => e.display && !isBuiltin(e.name))
          .map((e) => e.name)
      : [];
    if (mixed)
      return [
        mixedDisplay,
        mixedCatalog(allowed, options.displayTemplate === "typed"),
        ...(extensions.length
          ? [
              "Additional components",
              catalogLines("display", {
                components: extensions,
                verbosity: "detailed",
              }),
            ]
          : []),
        ...(samples ? ["Syntax example", samples] : []),
      ].join("\n\n");
    return [
      "# Standard display components",
      "Use listed static JSX tags in the user's language. Quote strings, wrap other JSON literals in braces. No fences, scripts, HTML, handlers, credentials or automatic actions.",
      standardDisplayCatalog(allowed, options.verbosity ?? "minimal"),
      ...(samples ? ["Syntax example", samples] : []),
    ].join("\n\n");
  }
  actions ??= demoActions;
  const buttons = publicComponents().some(
    (entry) =>
      entry.displayAction &&
      (!options.components || options.components.includes(entry.name)),
  );
  if (options.verbosity === "minimal") {
    const enabled = buttons && Object.keys(actions).length > 0;
    return [
      minimalRules.display,
      catalogLines("display", options, enabled),
      ...(enabled ? [actionRules(actions, true)] : []),
    ].join("\n");
  }
  const rules = options.components
    ? displayRules.split("## Example")[0].trim()
    : displayRules;
  const instructions = actionRules(buttons ? actions : {});
  const sample = options.components
    ? filteredDisplayExample(options.components, actions)
    : "";
  return [
    rules,
    "## Buttons",
    instructions,
    "## Available tags",
    catalogLines(
      "display",
      options,
      buttons && Object.keys(actions).length > 0,
    ),
    ...(options.components?.length
      ? [
          "Use angle brackets and write attributes on the opening tag. Do not print the catalog or field names as prose. Close tags without children with />.",
        ]
      : []),
    ...(sample ? ["## Static syntax example with sample data", sample] : []),
  ].join("\n\n");
}

export function buildPrompt(
  strategy: StateInjection = jsonState,
  mode: RenderMode = "interactive",
  actions?: DisplayActionDescriptions,
  options: PromptOptions = {},
) {
  if (mode === "display") return buildDisplayPrompt(actions, options);
  if (options.verbosity === "minimal")
    return [
      minimalRules.interactive,
      strategy.instructions,
      catalogLines("interactive", options),
    ]
      .filter(Boolean)
      .join("\n");
  const restricted = !!options.components;
  const compact = options.verbosity === "compact";
  const rules = restricted ? filteredRules : system;
  return [
    rules,
    ...(strategy.instructions ? [strategy.instructions] : []),
    compact
      ? "# Available tags"
      : "# Available tags, props and events (? marks optional fields, void events have no arguments)",
    catalogLines("interactive", options),
    ...(!compact && !restricted
      ? featured().map(
          ({ title, source }) => "## Example · " + title + "\n\n" + source,
        )
      : []),
  ].join("\n\n");
}
const filteredRules = readFileSync(
  new URL("../../../../prompts/interactive-filtered.md", import.meta.url),
  "utf8",
).trim();
export function promptFor(config: PromptConfig = {}) {
  return buildPrompt(
    config.stateInjection,
    config.mode,
    config.displayActions,
    config,
  );
}
export function modelMessages(
  question: string,
  history: HistoryEntry[],
  snapshots: Snapshot[],
  strategy: StateInjection = jsonState,
  mode: RenderMode = "interactive",
  actions?: DisplayActionDescriptions,
  options: PromptOptions = {},
): ModelRequest["messages"] {
  return [
    { role: "system", content: buildPrompt(strategy, mode, actions, options) },
    ...history.map(({ role, content }) => ({ role, content })),
    {
      role: "user",
      content:
        mode === "display" ? question : strategy.encode(question, snapshots),
    },
  ];
}
