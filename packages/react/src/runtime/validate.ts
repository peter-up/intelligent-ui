import { normalizeTree, type Repair } from "../normalizer";
import { catalog, validateEvent, validateNode } from "../protocol/catalog";
import type { Child, Frame, Input } from "../protocol";
export function validateFrame(
  frame: Frame,
  components?: readonly string[],
  repairs?: Repair[],
) {
  let count = 0;
  function check(nodes: Child[], depth: number) {
    if (!Array.isArray(nodes) || depth > 75)
      throw Error("Component tree is too deep");
    const keys = new Set<string>();
    for (const node of nodes) {
      if (++count > 4500) throw Error("Too many components");
      if (typeof node === "string") continue;
      if (
        !node ||
        typeof node.type !== "string" ||
        !node.props ||
        typeof node.props !== "object" ||
        !node.events ||
        typeof node.events !== "object"
      )
        throw Error("Invalid component");
      if (node.props.key != null) {
        const key = String(node.props.key);
        if (keys.has(key)) throw Error("Duplicate sibling key");
        keys.add(key);
      }
      if (
        components &&
        node.type !== "markdown" &&
        !components.includes(node.type)
      )
        throw Error("Component not enabled: " + node.type);
      const entry = catalog.get(node.type);
      if (entry) {
        const key = node.props.key;
        node.props = validateNode(entry, node);
        if (key !== undefined) node.props.key = key;
      }
      for (const [event, target] of Object.entries(node.events)) {
        const allowed = entry
          ? Object.hasOwn(entry.events, event)
          : /^on[A-Z]\w*$/.test(event);
        if (
          !allowed ||
          typeof target !== "string" ||
          !target.endsWith(":" + event)
        )
          throw Error("Event not allowed: " + event);
      }
      check(node.children, depth + 1);
    }
  }
  if (
    !frame.state ||
    Array.isArray(frame.state) ||
    typeof frame.state !== "object" ||
    JSON.stringify(frame.state).length > 64000
  )
    throw Error("Invalid state");
  if (
    frame.copy !== undefined &&
    (typeof frame.copy !== "string" || frame.copy.length > 4096)
  )
    throw Error("Invalid clipboard request");
  const result = normalizeTree(frame.tree);
  check(result.tree, 0);
  frame.tree = result.tree;
  if (repairs) for (const repair of result.repairs) repairs.push(repair);
  return frame;
}

// Resolve the callback against the committed frame. Never infer a component
// or event from a caller-supplied token.
export function validateInput(
  frame: Frame,
  input: Extract<Input, { type: "event" }>,
) {
  function visit(tree: Child[]): boolean {
    for (const node of tree) {
      if (typeof node === "string") continue;
      if (!node.props.disabled)
        for (const [name, target] of Object.entries(node.events)) {
          if (target !== input.target) continue;
          const component = catalog.get(node.type);
          if (component) validateEvent(component, name, input.value);
          return true;
        }
      if (visit(node.children)) return true;
    }
    return false;
  }
  if (!visit(frame.tree)) throw Error("Control is no longer available");
}
