import { Fragment, type ReactNode } from "react";
import {
  createLibrary,
  createParser,
  defineComponent,
  Renderer as OpenRenderer,
} from "@openuidev/react-lang";
import { A2uiSurface, useNodeView, type NodeViewProps } from "@a2ui/react";
import { Catalog, MessageProcessor } from "@a2ui/web_core";
import { CommonSchemas, isValidUax31Identifier } from "@a2ui/web_core/v1_0";
import { z } from "zod";
import { z as legacy } from "zod3";
import {
  standardNames,
  standardCatalog,
  standardSlots,
  isStandard,
  type StandardName,
  type VNode,
} from "@intelligent-ui/react/protocol";
import type { Node } from "./score";
export const catalogId = "https://example.org/generative-ui-bench/v1";
type Props = Record<string, unknown>;
type View = (
  name: StandardName,
  props: Props,
  children: ReactNode,
  parts: VNode[],
) => ReactNode;
const data = (name: StandardName, props: Props) =>
  Object.fromEntries(
    Object.entries(props).filter(
      ([k]) =>
        !standardSlots(name).some(([field]) => field === k) &&
        (props[k] != null ||
          standardCatalog[name].props.find(([key]) => key === k)?.[1].req),
    ),
  );
function childValues(name: StandardName, p: Props, ordered = false) {
  const fields = standardSlots(name);
  if (ordered && name === "Form")
    fields.sort(([k]) => (k === "fields" ? -1 : 1));
  return fields.flatMap(([k]) =>
    p[k] == null ? [] : Array.isArray(p[k]) ? p[k] : [p[k]],
  );
}
function requireName(value: unknown): StandardName {
  if (typeof value !== "string" || !isStandard(value))
    throw Error("unknown-type");
  return value;
}
function guard() {
  let count = 0;
  return (depth: number) => {
    if (depth > 70 || ++count > 4500) throw Error("invalid-graph");
  };
}
function openTree(root: unknown) {
  const check = guard();
  function visit(value: unknown, depth: number): VNode {
    check(depth);
    const el = value as { typeName: string; props: Props };
    const name = requireName(el?.typeName);
    return {
      type: name,
      props: data(name, el.props),
      events: {},
      children: childValues(name, el.props).map((x) => visit(x, depth + 1)),
    };
  }
  return visit(root, 0);
}
function makeLibrary(view: View, ordered = false) {
  const components = standardNames.map((name) => {
    const def = standardCatalog[name];
    const shape: Record<string, z.ZodType> = {};
    for (const [k, f] of def.props) {
      const t = f.enum
        ? z.enum(f.enum)
        : f.t === "string"
          ? z.string()
          : f.t === "number"
            ? z.number()
            : f.t === "boolean"
              ? z.boolean()
              : f.t === "ref"
                ? z.unknown()
                : z.array(z.unknown());
      shape[k] = f.req ? t : t.optional();
    }
    return defineComponent({
      name,
      description: def.desc,
      props: z.object(shape),
      component: ({ props, renderNode }) => {
        const children = childValues(name, props, ordered);
        return view(
          name,
          data(name, props),
          renderNode(children),
          children.map(openTree),
        );
      },
    });
  });
  return createLibrary({ root: "Card", components });
}
export const openLibrary = makeLibrary(() => null);
const parser = createParser(openLibrary.toJSONSchema(), "Card");
function plain(n: VNode): Node {
  return {
    type: n.type,
    props: n.props,
    children: (n.children as VNode[]).map(plain),
  };
}
export function parseOpen(text: string) {
  const { root, meta } = parser.parse(text);
  if (
    !root ||
    meta.incomplete ||
    meta.errors.length ||
    meta.unresolved.length ||
    meta.orphaned.length
  )
    throw Error("openui-invalid");
  return plain(openTree(root));
}

export function a2Messages(text: string) {
  const decoded = text.trim().startsWith("[")
    ? JSON.parse(text)
    : text
        .trim()
        .split("\n")
        .filter((x) => x.trim())
        .map((x) => JSON.parse(x));
  if (!Array.isArray(decoded) || !decoded.length || decoded.length > 4500)
    throw Error("bad-messages");
  for (const m of decoded)
    if (m.version !== "1.0" || (!m.createSurface && !m.updateComponents))
      throw Error("unsupported-message");
  return decoded;
}
function a2Graph(messages: ReturnType<typeof a2Messages>) {
  const nodes = new Map<string, Props>();
  for (const m of messages) {
    for (const el of m.updateComponents?.components ?? []) {
      if (typeof el.id !== "string" || nodes.has(el.id))
        throw Error("invalid-id");
      nodes.set(el.id, el);
    }
  }
  const check = guard(),
    seen = new Set<string>(),
    cache = new Map<string, VNode>();
  function visit(id: unknown, depth: number): VNode {
    check(depth);
    if (typeof id !== "string" || !nodes.has(id))
      throw Error("missing-reference");
    if (cache.has(id)) return cache.get(id)!;
    seen.add(id);
    const { id: _, component, ...props } = nodes.get(id)!;
    const name = requireName(component);
    const result = {
      type: name,
      events: {},
      props: data(name, props),
      children: childValues(name, props).map((x) => visit(x, depth + 1)),
    };
    cache.set(id, result);
    return result;
  }
  const tree = visit("root", 0);
  return { tree, visit, orphan: seen.size !== nodes.size };
}
const implementations = standardNames.map((name) => {
  const def = standardCatalog[name];
  const shape: Record<string, legacy.ZodTypeAny> = {};
  for (const [k, f] of def.props) {
    const t = standardSlots(name).some(([key]) => key === k)
      ? f.t === "ref"
        ? CommonSchemas.ComponentId
        : CommonSchemas.ChildList
      : f.enum
        ? legacy.enum(f.enum as [string, ...string[]])
        : f.t === "string"
          ? legacy.string()
          : f.t === "number"
            ? legacy.number()
            : f.t === "boolean"
              ? legacy.boolean()
              : legacy.array(legacy.unknown());
    shape[k] = f.req ? t : t.optional();
  }
  return { name, schema: legacy.object(shape) };
});
function a2Catalog(
  view: View,
  visit: ReturnType<typeof a2Graph>["visit"],
  ordered = false,
) {
  return new Catalog(
    catalogId,
    "1.0",
    implementations.map((api) => ({
      ...api,
      render: () => null,
      view: ({ node, buildChild }: NodeViewProps) => {
        const { viewProps, viewBuildChild } = useNodeView(node, buildChild);
        const refs = childValues(api.name, viewProps, ordered);
        const elements = refs.map((value, i) => (
          <Fragment key={i}>{viewBuildChild(String(value))}</Fragment>
        ));
        return view(
          api.name,
          data(api.name, viewProps),
          elements,
          visit(node.componentId, 1).children as VNode[],
        );
      },
    })),
    [],
  );
}
const checker = a2Catalog(
  () => null,
  () => {
    throw Error();
  },
);
export function parseA2(text: string) {
  const messages = a2Messages(text);
  const processor = new MessageProcessor([checker]);
  try {
    const errors = processor.processMessagesWithErrors(messages);
    if (errors.length || processor.model.surfacesMap.size !== 1)
      throw Error(
        JSON.stringify(errors[0])?.includes("UAX #31")
          ? "a2ui-invalid-id"
          : "a2ui-invalid",
      );
    const graph = a2Graph(messages);
    if (graph.orphan) throw Error("orphan");
    return plain(graph.tree);
  } finally {
    processor.dispose();
  }
}
// Adapter-only recovery. Rewrite IDs and declared references together. Reject
// duplicates and leave content and all non-reference props unchanged.
export function normalizeA2Ids(messages: ReturnType<typeof a2Messages>) {
  const nodes = messages.flatMap((m) => m.updateComponents?.components ?? []);
  const ids = new Set<string>();
  for (const n of nodes) {
    if (typeof n.id !== "string" || !n.id.trim() || ids.has(n.id))
      throw Error("invalid-id");
    ids.add(n.id);
  }
  const map = new Map<string, string>();
  for (const id of ids)
    if (!isValidUax31Identifier(id)) {
      let replacement = "node" + map.size;
      while (ids.has(replacement)) replacement += "_";
      map.set(id, replacement);
    }
  const rename = (id: string) => {
    if (!ids.has(id)) throw Error("missing-reference");
    return map.get(id) ?? id;
  };
  if (map.size)
    for (const node of nodes) {
      node.id = rename(node.id);
      for (const [k] of standardSlots(requireName(node.component))) {
        const v = node[k];
        if (v != null) node[k] = Array.isArray(v) ? v.map(rename) : rename(v);
      }
    }
  return map.size;
}
export function renderNative(view: View, repair?: (s: string) => void) {
  const library = makeLibrary(view, !!repair);
  let previous: MessageProcessor | undefined;
  return {
    reset() {
      previous?.dispose();
      previous = undefined;
    },
    openui(source: string, onError: () => void) {
      return (
        <OpenRenderer
          library={library}
          response={source}
          isStreaming={false}
          onError={(errors) => {
            if (errors.length) onError();
          }}
        />
      );
    },
    a2ui(source: string) {
      const messages = a2Messages(source);
      if (repair) {
        const changes = normalizeA2Ids(messages);
        if (changes) repair("a2ui:remap-ids:" + changes);
      }
      const graph = a2Graph(messages);
      const processor = new MessageProcessor([
        a2Catalog(view, graph.visit, !!repair),
      ]);
      previous = processor;
      const errors = processor.processMessagesWithErrors(messages);
      if (errors.length || processor.model.surfacesMap.size !== 1)
        throw Error(
          JSON.stringify(errors[0])?.includes("UAX #31")
            ? "a2ui-invalid-id"
            : "a2ui-invalid",
        );
      const surface = Array.from(processor.model.surfacesMap.values())[0];
      return <A2uiSurface surface={surface} />;
    },
  };
}
