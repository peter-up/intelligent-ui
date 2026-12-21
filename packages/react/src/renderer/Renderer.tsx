import { viewFor } from "../components/define";
import { useHostView, type HostViewProps } from "../react/UIProvider";
import { ActionContext, type DisplayActions } from "../display/actions";
import {
  Component,
  createContext,
  useContext,
  useMemo,
  memo,
  Suspense,
  type ReactNode,
} from "react";
import { nodeKey } from "../protocol/reconcile";
import { expandShorthand } from "../protocol/catalog/shorthand";
import { checkNode, validateEvent } from "../components/define";
import type { Child, Input, VNode } from "../protocol";
import { useDefinition } from "./useDefinition";

const FallbackView = ({ children }: { children: ReactNode }) => (
  <span role="alert">Missing component view for {children}</span>
);

type Send = (input: Extract<Input, { type: "event" }>) => void;

function literal(text: string) {
  return text
    .split(/(\*\*[^*]+\*\*)/)
    .map((s, i) =>
      s.startsWith("**") ? <strong key={i}>{s.slice(2, -2)}</strong> : s,
    );
}
function childrenOf(tree: Child[], send: Send): ReactNode {
  if (!tree.length) return null;
  return tree.map((node, i) =>
    typeof node === "string" ? (
      literal(node)
    ) : (
      <Branch key={nodeKey(node, i)} node={node} send={send} />
    ),
  );
}
type BranchProps = { node: VNode; send: Send };
const Allowed = createContext<ReadonlySet<string> | undefined>(undefined);
function Loading() {
  return (
    <span
      className="iui-loading"
      role="status"
      aria-label="Loading component"
    />
  );
}
class ComponentBoundary extends Component<{
  node: VNode;
  children: ReactNode;
}> {
  state: { failed: boolean; node: VNode } = {
    failed: false,
    node: this.props.node,
  };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  static getDerivedStateFromProps(
    { node }: { node: VNode },
    state: { node: VNode },
  ) {
    return node === state.node ? null : { failed: false, node };
  }
  render() {
    return this.state.failed ? (
      <span className="iui-issue" role="alert">
        {this.props.node.type} could not be displayed
      </span>
    ) : (
      this.props.children
    );
  }
}

const Branch = memo(function Branch(props: BranchProps) {
  const { node } = props;
  const allowed = useContext(Allowed);
  if (node.type === "#loading") return <Loading />;
  if (node.type === "#error")
    return (
      <span role="alert" className="iui-issue">
        {String(node.props.message)}
      </span>
    );
  if (allowed && node.type !== "markdown" && !allowed.has(node.type))
    return <span role="alert">Component not enabled: {node.type}</span>;
  return (
    <ComponentBoundary node={node}>
      <Suspense fallback={<Loading />}>
        <ViewNode {...props} />
      </Suspense>
    </ComponentBoundary>
  );
});
function ViewNode({ node: input, send }: BranchProps) {
  const allowed = useContext(Allowed);
  const entry = useDefinition(input.type);
  const Host = useHostView(input.type);
  if (!entry)
    return (
      <span>{childrenOf(input.children, send) ?? "[" + input.type + "]"}</span>
    );
  let node: VNode;
  try {
    node = expandShorthand(entry, input, { allowed });
  } catch {
    return <span role="alert">{entry.name} has invalid shorthand</span>;
  }
  const { props: parsed, slots, data, issue } = checkNode(entry, node);
  if (issue)
    return (
      <span role="alert">
        {entry.name} has invalid children ({issue})
      </span>
    );
  if (
    allowed &&
    node.children.some(
      (c) =>
        typeof c !== "string" &&
        !allowed.has(c.type) &&
        !["markdown", "#loading", "#error"].includes(c.type),
    )
  )
    return <span role="alert">Child component not enabled</span>;
  const layout =
    entry.children.kind === "content" ? entry.children.deduplicate : undefined;
  const visible = node.children.filter((c) => {
    if (typeof c === "string") return true;
    if (!Host && data.has(c)) return false;
    const field =
      layout && Object.hasOwn(layout, c.type) ? layout[c.type] : undefined;
    return (
      !field ||
      c.children.length > 0 ||
      node.props[field] == null ||
      node.props[field] !== c.props.text
    );
  });
  const children = childrenOf(visible, send);
  if (!parsed.success)
    return <span role="alert">{entry.name} has invalid props</span>;
  const DefaultView = viewFor(entry) ?? FallbackView;
  const viewProps: Omit<HostViewProps, "DefaultView"> = {
    props: parsed.data,
    parts: node.children,
    slots,
    renderSlot: (name) => childrenOf([...(slots[name] ?? [])], send),
    children,
    text: node.children.filter((x) => typeof x === "string").join(""),
    bound: (name) => Object.hasOwn(node.events, name),
    emit: (event, payload) => {
      const target = node.events[event];
      if (!target || node.props.disabled) return;
      send({
        type: "event",
        target,
        value: validateEvent(entry, event, payload),
      });
    },
  };
  return Host ? (
    <Host {...viewProps} DefaultView={DefaultView} />
  ) : (
    <DefaultView {...viewProps} />
  );
}
export function Renderer({
  tree,
  send,
  actions,
  components,
}: {
  tree: Child[];
  send: Send;
  actions?: DisplayActions;
  components?: readonly string[];
}) {
  const allowed = useMemo(
    () => (components ? new Set(components) : undefined),
    [JSON.stringify(components)],
  );
  return (
    <Allowed.Provider value={allowed}>
      <ActionContext.Provider value={actions}>
        <div className="document iui-document">{childrenOf(tree, send)}</div>
      </ActionContext.Provider>
    </Allowed.Provider>
  );
}
