import { chartIssue, type ChartData } from "./chart-data";
import { checkRules, type NormalizationRules } from "../../normalizer/rules";
import {
  checkContract,
  content,
  resolveChildren,
  type ChildContract,
  type Shorthand,
  type PromptHint,
} from "./children";
export type {
  ChildContract,
  ChildSlot,
  ChildSlots,
  Shorthand,
  PromptHint,
} from "./children";
export {
  resolveChildren,
  describeChildren,
  describeShorthand,
} from "./children";
import { z } from "zod";
import type { EventValue, VNode } from "../types";

/** Model-facing preference, independent of the runtime's accepted inputs. */
export interface ComponentPrompt {
  preferred: "props" | "composed" | "shorthand";
  example?: string;
  hint?: string;
  requires?: readonly string[];
}
export type Events = Record<string, z.ZodType>;
export type ContractConfig<S extends z.ZodObject, E extends Events> = {
  name: string;
  children?: ChildContract;
  shorthand?: Shorthand;
  chartData?: ChartData;
  hints?: readonly PromptHint[];
  prompt?: ComponentPrompt;
  displayAction?: boolean;
  normalize?: NormalizationRules;
  description: string;
  displayDescription?: string;
  category?: string;
  props: S;
  /** Recommended input shapes for generation only. Optionality always comes from props. */
  promptTypes?: {
    readonly [K in keyof z.input<S>]?: z.ZodType<unknown, z.input<S>[K]>;
  };
  /** Optional fields to advertise in minimal prompts. Required fields always remain. */
  compactProps?: readonly string[];
  minimalProps?: readonly (keyof z.input<S> & string)[];
  events?: E;
  example: string;
  /** Explicit opt-in to data-only rendering. */
  display?: boolean;
  internal?: boolean;
  promptExample?: string;
  hiddenProps?: readonly string[];
  binding?: {
    prop: keyof z.output<S> & string;
    event: keyof E & string;
    initial: EventValue;
  };
};
export interface ComponentEntry {
  name: string;
  children: ChildContract;
  shorthand?: Shorthand;
  chartData?: ChartData;
  hints?: readonly PromptHint[];
  prompt?: ComponentPrompt;
  displayAction?: boolean;
  normalize?: NormalizationRules;
  description: string;
  displayDescription?: string;
  category: string;
  props: z.ZodObject;
  promptTypes?: Readonly<Partial<Record<string, z.ZodType>>>;
  compactProps?: readonly string[];
  minimalProps?: readonly string[];
  events: Events;
  example: string;
  display: boolean;
  internal: boolean;
  promptExample?: string;
  hiddenProps?: readonly string[];
  binding?: { prop: string; event: string; initial: EventValue };
}
const definitions = new Map<string, ComponentEntry>();
export const catalog: ReadonlyMap<string, ComponentEntry> = definitions;
let snapshot: readonly ComponentEntry[] = [];
const listeners = new Set<() => void>();
function publish() {
  snapshot = Array.from(definitions.values()).filter(
    (entry) => !entry.internal,
  );
  for (const fn of listeners) fn();
}
export const publicComponents = () => snapshot;
export function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

// Each process loads the same definition modules. Rendering is invoked only
// by the React host. The server and VM validator consume their contracts.
export function defineComponent<S extends z.ZodObject, E extends Events = {}>(
  spec: ContractConfig<S, E>,
) {
  const { name } = spec;
  const events: Events = spec.events ?? {};
  if (!/^[A-Za-z][\w-]{0,60}$/.test(name) || definitions.has(name))
    throw Error("Invalid or conflicting component name " + name);
  if (!spec.description.trim() || (!spec.internal && !spec.example.trim()))
    throw Error(
      "Missing component description or runnable example for " + name,
    );
  for (const event of Object.keys(events)) {
    if (!/^on[A-Z]\w*$/.test(event) || Object.hasOwn(spec.props.shape, event))
      throw Error("Invalid event name or prop conflict for " + event);
  }
  if (
    spec.binding &&
    (!Object.hasOwn(events, spec.binding.event) ||
      !Object.hasOwn(spec.props.shape, spec.binding.prop))
  )
    throw Error("Invalid binding " + name);
  if (spec.binding) {
    const { prop, event, initial } = spec.binding;
    if (
      !spec.props.shape[prop].safeParse(initial).success ||
      !events[event].safeParse(initial).success
    )
      throw Error("Invalid initial binding value for " + name);
  }
  for (const [key, schema] of Object.entries(spec.promptTypes ?? {})) {
    if (!Object.hasOwn(spec.props.shape, key) || !(schema instanceof z.ZodType))
      throw Error("Invalid prompt type for " + name + "." + key);
  }
  if (spec.prompt) {
    const { preferred, example, requires } = spec.prompt;
    if (
      !["props", "composed", "shorthand"].includes(preferred) ||
      (preferred === "shorthand" && !spec.shorthand) ||
      (example != null && !example.trim()) ||
      requires?.some((k) => !/^[a-zA-Z][\w-]*$/.test(k))
    )
      throw Error("Invalid prompt configuration for " + name);
  }
  const children = spec.children ?? content;
  checkContract(children, spec.props.shape, spec.shorthand);
  if (
    children.kind === "text" &&
    children.prop &&
    spec.normalize?.textFromChildren &&
    children.prop !== spec.normalize.textFromChildren
  )
    throw Error("Conflicting text fields");
  const normalize =
    children.kind === "text" && children.prop && children.recoveryOnly
      ? { ...spec.normalize, textFromChildren: children.prop }
      : spec.normalize;
  if (normalize) checkRules(normalize, spec.props.shape);
  const entry: ComponentEntry = {
    ...spec,
    children,
    normalize,
    display: spec.display ?? false,
    internal: spec.internal ?? false,
    category: spec.category ?? "Extensions",
    events,
    example: spec.example.trim(),
  };
  definitions.set(name, entry);
  publish();
  return {
    ...entry,
    props: spec.props,
    events: events as E,
    unregister() {
      if (definitions.get(name) !== entry) return;
      definitions.delete(name);
      publish();
    },
  };
}

/** Share the exact checks used to decide whether recovery is needed. */
export function checkNode(entry: ComponentEntry, node: VNode) {
  const resolved = resolveChildren(entry.children, node.children);
  const issue =
    resolved.issue ??
    (entry.chartData && chartIssue(entry.chartData, node)) ??
    (entry.normalize?.liftNested && node.children.length !== 1
      ? "single-slot"
      : undefined);
  return {
    ...resolved,
    props: entry.props.safeParse(node.props),
    slotValid: !issue,
    issue,
  };
}

export function validateNode(
  entry: ComponentEntry,
  node: VNode,
  check = checkNode(entry, node),
) {
  if (!check.slotValid) throw Error(check.issue ?? "single-slot");
  const parsed = check.props;
  if (!parsed.success)
    throw Error(
      entry.name + " has invalid prop " + parsed.error.issues[0].path.join("."),
    );
  return parsed.data;
}

const eventJSON = z.json();
export function validateEvent(
  entry: ComponentEntry,
  event: string,
  value: unknown,
): EventValue | undefined {
  const schema = entry.events[event];
  if (!Object.hasOwn(entry.events, event) || !schema)
    throw Error("Undeclared event " + entry.name + "." + event);
  const result = schema.safeParse(value);
  if (!result.success)
    throw Error("Invalid event argument for " + entry.name + "." + event);
  if (result.data === undefined) return;
  const json = eventJSON.safeParse(result.data);
  if (!json.success || JSON.stringify(json.data).length > 64000)
    throw Error("Event arguments must be JSON serializable");
  return json.data;
}

export { defineComponent as defineContract };
