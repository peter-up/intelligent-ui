import { seriesGroup } from "../protocol/catalog/standard";
import { nestData, seriesLiteral } from "../normalizer/data";
import { recoverRequest } from "./request";
import { catalog, publicComponents, validateNode } from "../protocol/catalog";
import { MAX_SOURCE_LENGTH, type Child, type VNode } from "../protocol";
import {
  normalizeNode,
  acceptsBareEnum,
  resolveGroup,
  type Repair,
  type NodeContext,
} from "../normalizer";
import { expandShorthand } from "../protocol/catalog/shorthand";
import { readTag } from "./attributes";
import { Scanner } from "./scanner";

export interface DisplayOptions {
  components?: readonly string[];
  /** Throw on the first invalid tag instead of isolating it. */
  strict?: boolean;
  /** Opt in to final-turn recovery with the current user message only. */
  request?: string;
}
type Level = {
  node: VNode;
  keys: Set<string>;
  blocked: boolean;
  tag: string;
  context: NodeContext;
  repairStart: number;
  wrapper?: boolean;
  spaced?: Repair;
};
const node = (
  type: string,
  props: VNode["props"] = {},
  children: Child[] = [],
): VNode => ({ type, props, children, events: {} });
const level = (
  item: VNode,
  blocked = false,
  tag = item.type,
  context: NodeContext = { path: [] },
  repairStart = 0,
): Level => ({
  tag,
  context,
  repairStart,
  node: item,
  keys: new Set(),
  blocked,
});
const problem = (message: string) => node("#error", { message });

// A malformed response may use <|Name|> delimiters for an entire tree.
// Only accept a single, explicitly closed root, with every nested tag marked
// the same way. Do not rewrite prose, code, attribute values or partial tags.
function pipeDocument(text: string) {
  const source = text.trim();
  const root = /^<\|([A-Z][\w-]{0,60})\|>/.exec(source)?.[1];
  if (!root || !source.endsWith("</|" + root + "|>") || source.includes("`"))
    return;
  const token = /\s*<(\/?)\|([A-Z][\w-]{0,60})(\||\/|\s[^<>]*)?>/y;
  let out = "",
    count = 0;
  while (token.lastIndex < source.length) {
    const part = token.exec(source);
    if (!part || ++count > 9000) return;
    const [, closing, name, tail = ""] = part;
    out += "<" + closing + name + (tail === "|" ? "" : tail) + ">";
  }
  return count > 2 ? { root, source: out } : undefined;
}

/** Append-only scanner. Completed subtrees are never mutated after publication. */
export class DisplayParser {
  private scanner = new Scanner();
  private stack = [level(node("#root"))];
  private text = "";
  private done = false;
  private count = 0;
  private allowed?: Set<string>;
  readonly diagnostics: string[] = [];
  readonly repairs: Repair[] = [];
  readonly stats = { characters: 0, tags: 0 };
  constructor(private options: DisplayOptions = {}) {
    if (options.components) this.allowed = new Set(options.components);
  }
  // Concurrent React renders must not mutate the last committed parser.
  fork() {
    const next = new DisplayParser(this.options);
    next.scanner = Object.assign(new Scanner(), this.scanner);
    next.stack = this.stack.map(({ node: n, keys, ...rest }) => ({
      ...rest,
      node: { ...n, children: n.children.slice() },
      keys: new Set(keys),
    }));
    next.text = this.text;
    next.count = this.count;
    next.repairs.push(...this.repairs);
    next.done = this.done;
    next.diagnostics.push(...this.diagnostics);
    Object.assign(next.stats, this.stats);
    return next;
  }
  get finished() {
    return this.done;
  }
  private get rootSeries() {
    return (
      !this.options.strict &&
      catalog.get(seriesGroup.child)?.normalize?.seriesData
    );
  }
  private get current() {
    return this.stack.at(-1)!;
  }
  private issue(message: string) {
    if (this.options.strict) throw Error(message);
    for (const open of this.stack) if (open.wrapper) open.blocked = true;
    if (this.diagnostics.length < 100) this.diagnostics.push(message);
  }
  private add(item: Child) {
    if (++this.count > 4500) throw Error("Too many components");
    if (!this.current.blocked) this.current.node.children.push(item);
  }
  private prose() {
    if (this.current.blocked || !this.text.trim()) return;
    return this.stack.length === 1
      ? node("markdown", {}, [this.text])
      : this.text.replace(/^\s*\n\s*|\s*\n\s*$/g, "");
  }
  private flushText() {
    const child = this.prose();
    if (child) this.add(child);
    this.text = "";
  }
  private broken() {
    this.flushText();
    this.issue("Incomplete tag");
    if (catalog.get(this.current.node.type)?.displayAction)
      this.current.blocked = true;
    this.add(problem("Incomplete tag"));
  }
  private expand(item: VNode, committed: boolean, partial = !committed) {
    const contract = catalog.get(item.type);
    if (!contract) return item;
    return expandShorthand(contract, item, {
      display: true,
      allowed: this.allowed,
      partial,
      add: (depth) => {
        if (this.stack.length + depth > 71 && committed)
          throw Error("Component nesting is too deep");
        if (committed && ++this.count > 4500)
          throw Error("Too many components");
      },
    });
  }
  // Empty series can only be resolved after their siblings have arrived.
  private checkPending(children: Child[]) {
    return children.map((n) => {
      if (
        typeof n === "string" ||
        n.children.length ||
        catalog.get(n.type)?.chartData !== "series"
      )
        return n;
      this.issue(n.type + " missing-series");
      return problem(n.type + " needs a data series");
    });
  }
  private unwrap(entry: Level): VNode {
    const { node: wrapper, tag, context } = entry;
    const child = wrapper.children[0];
    if (
      catalog.has(tag) ||
      wrapper.children.length !== 1 ||
      !child ||
      typeof child === "string" ||
      !catalog.get(child.type)?.normalize?.transparentWrappers?.includes(tag)
    )
      throw Error("Invalid transparent wrapper " + tag);
    this.repairs.push({
      code: "unwrap",
      component: child.type,
      field: "wrapper",
      path: context.path,
      line: context.line,
      column: context.column,
      before: tag,
      after: child.type,
    });
    return child;
  }
  private close(unclosed = false) {
    const entry = this.stack.pop()!;
    const { node: item, blocked, context, repairStart } = entry;
    if (unclosed) this.issue("Unclosed tag " + entry.tag);
    if (
      blocked ||
      (unclosed &&
        (entry.spaced ||
          entry.wrapper ||
          catalog.get(item.type)?.displayAction))
    ) {
      this.repairs.length = repairStart;
      this.add(problem(entry.tag + " could not be displayed"));
      return;
    }
    let nodes: VNode[];
    try {
      const canonical = entry.wrapper
        ? this.unwrap(entry)
        : this.expand(item, true, unclosed);
      const result =
        this.options.strict || entry.wrapper
          ? { nodes: [canonical], repairs: [], check: undefined }
          : normalizeNode(canonical, context);
      const first = result.nodes[0];
      const contract = catalog.get(first.type);
      if (!contract?.display || contract.internal)
        throw Error("Unavailable component " + first.type);
      const parentRule = catalog.get(this.current.node.type)?.normalize
        ?.adjacentData;
      const check = result.check;
      const defer =
        check?.issue === "missing-series" &&
        !unclosed &&
        ((this.stack.length === 1 &&
          (this.options.request ||
            (this.rootSeries &&
              seriesGroup.owners.some((name) => name === first.type)))) ||
          (parentRule?.kind === "series" &&
            parentRule.owners.includes(first.type)));
      const parsed = validateNode(
        contract,
        first,
        defer ? { ...check, issue: undefined, slotValid: true } : check,
      );
      if (contract.normalize?.adjacentData?.kind === "series") {
        result.nodes[0] = {
          ...first,
          children: this.checkPending(first.children),
        };
      }
      if (contract.displayAction) {
        if (first.props.params !== undefined && first.props.value !== undefined)
          throw Error("A button cannot supply both params and value");
        if (!parsed.action) throw Error("A display button requires an action");
      }
      // Recheck keys in their final sibling scope, including lifted nodes.
      const keys = new Set<string>();
      for (const n of result.nodes) {
        const key = n.props.key;
        if (key === undefined) continue;
        if (typeof key !== "string" && typeof key !== "number")
          throw Error("Invalid key");
        if (this.current.keys.has(String(key)) || keys.has(String(key)))
          throw Error("Duplicate sibling key");
        keys.add(String(key));
      }
      for (const key of keys) this.current.keys.add(key);
      if (entry.spaced) this.repairs.splice(repairStart, 0, entry.spaced);
      for (const repair of result.repairs) this.repairs.push(repair);
      nodes = result.nodes;
    } catch (error) {
      this.issue((error as Error).message);
      this.repairs.length = repairStart;
      const reason = (error as Error).message;
      this.add(
        problem(
          catalog.get(entry.tag)?.chartData
            ? entry.tag + " could not be displayed (" + reason + ")"
            : entry.tag + " could not be displayed",
        ),
      );
      return;
    }
    for (const n of nodes) this.add(n);
  }
  private tag(raw: string, line: number, column: number) {
    const original = raw;
    raw = raw.replace(/^<(\/?)[ \t]+/, "<$1");
    const spaced = original !== raw;
    this.flushText();
    if (++this.stats.tags > 9000) throw Error("Too many tags");
    const [, closing, tag] = /^<(\/?)([A-Za-z][\w-]*)/.exec(raw)!;
    const spaceRepair = (ctx: NodeContext): Repair | undefined => {
      if (spaced)
        return {
          code: "tag-space",
          component: tag,
          field: "tag",
          path: ctx.path,
          line,
          column,
          before: original.slice(0, original.indexOf(tag) + tag.length),
          after: (closing ? "</" : "<") + tag,
        };
    };
    if (closing) {
      if (!/^<\/[A-Za-z][\w-]*\s*>$/.test(raw)) {
        this.issue("Malformed closing tag");
        return;
      }
      const at = this.stack.findLastIndex((x) => x.tag === tag);
      if (at < 1) {
        // An otherwise invalid single-input field can contain a prematurely
        // self-closed select followed by its options and an explicit end tag.
        const field = this.current;
        const rule = catalog.get(field.node.type)?.normalize?.adjacentData;
        if (
          !this.options.strict &&
          !field.blocked &&
          rule?.kind === "options" &&
          rule.owners.includes(tag)
        ) {
          const candidate = normalizeNode(field.node, field.context);
          const first = candidate.nodes[0].children[0];
          if (
            candidate.nodes.length === 1 &&
            typeof first !== "string" &&
            first?.type === tag &&
            candidate.repairs.some((r) => r.code === "nest-data")
          ) {
            field.node = candidate.nodes[0];
            this.repairs.push(...candidate.repairs);
            return;
          }
        }
        this.issue("Mismatched closing tag " + tag);
        return;
      }
      while (this.stack.length - 1 > at) this.close(true);
      const repair = spaceRepair(this.current.context);
      if (repair) this.repairs.push(repair);
      this.close();
      return;
    }
    const parent = this.current;
    const context: NodeContext = {
      path: parent.wrapper
        ? parent.context.path
        : [...parent.context.path, parent.node.children.length],
      parent: parent.wrapper ? parent.context.parent : parent.node.type,
      line,
      column,
    };
    const repairStart = this.repairs.length;
    let item = node(tag),
      blocked = parent.blocked;
    if (!blocked)
      try {
        if (catalog.get(parent.node.type)?.displayAction)
          throw Error("Display buttons only accept text");
        // Registered names always win, even when the host has disabled them.
        if (
          !this.options.strict &&
          !catalog.has(tag) &&
          /^<[A-Z][\w-]*[ \t]*>$/.test(raw) &&
          publicComponents().some(
            (c) =>
              c.display &&
              !c.internal &&
              (!this.allowed || this.allowed.has(c.name)) &&
              c.normalize?.transparentWrappers?.includes(tag),
          )
        ) {
          if (this.stack.length > 70)
            throw Error("Component nesting is too deep");
          this.stack.push({
            ...level(item, false, tag, context, repairStart),
            wrapper: true,
          });
          return;
        }
        const group =
          !this.options.strict && raw === "<" + tag + ">"
            ? resolveGroup(
                tag,
                this.stack.map((x) => x.node.type),
              )
            : undefined;
        const name = group?.type ?? tag;
        const contract = catalog.get(name);
        if (
          !contract?.display ||
          contract.internal ||
          (this.allowed && !this.allowed.has(name))
        )
          throw Error("Unsupported display tag " + tag);
        const bare: string[] = [];
        const props =
          group?.props ??
          readTag(
            raw,
            this.options.strict
              ? undefined
              : (k, v) => {
                  if (!acceptsBareEnum(name, k, v)) return false;
                  bare.push(k);
                  return true;
                },
            !this.options.strict && contract.normalize?.numericColumn
              ? (raw) => {
                  context.separatedData = raw;
                }
              : undefined,
            !this.options.strict &&
              contract.normalize?.seriesData &&
              catalog.get(parent.node.type)?.chartData === "series" &&
              raw.endsWith("/>")
              ? (value) => {
                  const numbers = seriesLiteral(
                    value,
                    parent.node.props.labels,
                  );
                  if (numbers) context.seriesLiteral = value;
                  return numbers;
                }
              : undefined,
          );
        if (bare.length) context.bare = bare;
        if (group) context.group = tag;
        // Reject conflicting keys before the first streaming preview as well.
        if (props.key !== undefined) {
          if (typeof props.key !== "string" && typeof props.key !== "number")
            throw Error("Invalid key");
          if (parent.keys.has(String(props.key)))
            throw Error("Duplicate sibling key");
        }
        item = node(name, { ...props });
      } catch (error) {
        this.issue((error as Error).message);
        if (catalog.get(parent.node.type)?.displayAction) parent.blocked = true;
        blocked = true;
      }
    if (this.stack.length > 70 && !raw.endsWith("/>"))
      throw Error("Component nesting is too deep");
    this.stack.push({
      ...level(item, blocked, tag, context, repairStart),
      spaced: spaceRepair(context),
    });
    if (raw.endsWith("/>")) this.close();
  }
  write(chunk: string) {
    if (this.done) throw Error("Display stream has ended");
    this.stats.characters += chunk.length;
    if (this.stats.characters > MAX_SOURCE_LENGTH)
      throw Error("Response exceeds the length limit");
    this.scanner.write(chunk, {
      text: (s) => {
        if (!this.current.blocked) this.text += s;
      },
      spaced: (name, closing) => {
        // Keep comparisons in prose literal. Only a matching current tag
        // may be closed, and only registered Display names can be opened.
        if (
          closing
            ? this.current.tag !== name
            : !/(?:^|\n)[ \t]*$/.test(this.text)
        )
          return false;
        const entry = catalog.get(name);
        if (!entry?.display || entry.internal) return false;
        if (this.options.strict)
          throw Error("Whitespace before display tag " + name);
        return true;
      },
      tag: (s, line, column) => this.tag(s, line, column),
      broken: () => this.broken(),
    });
    return this;
  }
  snapshot(): Child[] {
    if (
      !this.done &&
      !this.options.strict &&
      !this.stats.tags &&
      /^\s*<\|[A-Z][\w-]{0,60}\|>/.test(this.text)
    )
      return [node("#loading")];
    // Project only the open path. A preview never commits repairs, keys or
    // text to a level shared with a later snapshot or another fork.
    let inner: Child[] = [];
    const prose = this.prose();
    for (let i = this.stack.length - 1; i >= 0; i--) {
      const { node: n, blocked, context } = this.stack[i];
      const children = n.children.concat(inner);
      if (i === this.stack.length - 1) {
        if (prose) children.push(prose);
        if (
          /^<\/?[A-Za-z]/.test(this.scanner.pending) &&
          !this.scanner.pending.startsWith("</") &&
          !catalog.get(n.type)?.displayAction
        )
          children.push(node("#loading"));
      }
      // A pending series is not a rendering error until the stream finishes.
      if (!i) {
        const visible: Child[] = [];
        let pendingSeries = false;
        for (const child of children) {
          // Keep provisional data rows inside the chart placeholder. A fork
          // may still append a conflicting series before the stream ends.
          if (
            pendingSeries &&
            typeof child !== "string" &&
            child.type === seriesGroup.child
          )
            continue;
          const pending =
            typeof child !== "string" &&
            !child.children.length &&
            catalog.get(child.type)?.chartData === "series";
          pendingSeries = pending && !!this.rootSeries;
          visible.push(pending ? node("#loading") : child);
        }
        return visible;
      }
      if (this.stack[i].wrapper || this.stack[i].spaced) {
        inner = [node("#loading")];
        continue;
      }
      if (blocked) {
        inner = [problem(n.type + " could not be displayed")];
        continue;
      }
      if (catalog.get(n.type)?.chartData) {
        inner = [node("#loading")];
        continue;
      }
      const draft = {
        ...n,
        children,
        props: catalog.get(n.type)?.displayAction
          ? { ...n.props, disabled: true }
          : n.props,
      };
      try {
        const canonical = this.expand(draft, false);
        inner = this.options.strict
          ? [canonical]
          : normalizeNode(canonical, context).nodes;
      } catch {
        inner = [node("#loading")];
      }
      if (inner.length > 1) {
        const duplicates = new Set(this.stack[i - 1].keys);
        for (const c of inner) {
          if (typeof c === "string" || c.props.key == null) continue;
          const k = String(c.props.key);
          if (duplicates.has(k)) {
            inner = [problem("Duplicate sibling key")];
            break;
          }
          duplicates.add(k);
        }
      }
    }
    return [];
  }
  finish(): Child[] {
    if (!this.done) {
      const pending = this.scanner.pending;
      if (this.scanner.literalPending) this.text += pending;
      else if (pending) this.broken();
      this.scanner.pending = "";
      if (
        !this.stats.tags &&
        !this.diagnostics.length &&
        this.text.trimStart().startsWith("<|")
      ) {
        const candidate = pipeDocument(this.text);
        if (candidate && catalog.get(candidate.root)?.display) {
          if (this.options.strict) throw Error("Malformed Display delimiters");
          // Reuse every strict parser check, including the host allowlist.
          // Commit atomically so a bad subtree cannot expose working controls.
          try {
            const tree = parseDisplay(candidate.source, false, {
              components: this.options.components,
              strict: true,
            });
            const first = tree[0];
            if (
              tree.length === 1 &&
              typeof first !== "string" &&
              first.type === candidate.root &&
              first.children.length
            ) {
              this.current.node.children = tree;
              this.repairs.push({
                code: "tag-pipe",
                component: first.type,
                field: "tag",
                path: [0],
                before: "<|" + first.type + "|>",
                after: "<" + first.type + ">",
              });
              this.text = "";
            }
          } catch {
            this.issue("Invalid pipe-delimited Display tree");
          }
        }
      }
      this.flushText();
      while (this.stack.length > 1) this.close(true);
      const request = this.options.request;
      const root = this.current.node;
      // At the document boundary there is no Card to own adjacent data.
      // Use exactly the same rule and wait for the complete sibling group.
      if (this.rootSeries && !this.diagnostics.length) {
        root.children = nestData(
          root.children,
          seriesGroup,
          (owner, index, count) => {
            this.repairs.push({
              code: "nest-data",
              component: owner,
              field: "children",
              path: [index],
              before: count + " " + seriesGroup.child + " sibling(s)",
              after: owner + ".children",
            });
          },
        );
      }
      if (!this.options.strict && request) {
        const recovered =
          !this.diagnostics.length &&
          recoverRequest(root.children, request, this.allowed);
        if (recovered) {
          root.children = recovered.tree;
          this.repairs.push(recovered.repair);
        }
      }
      if (!this.options.strict && (request || this.rootSeries))
        root.children = this.checkPending(root.children);
      this.done = true;
    }
    return this.current.node.children.slice();
  }
}

/** Strict one-shot validation for authors and tests. Streaming views recover locally. */
export function parseDisplay(
  source: string,
  partial = false,
  options: DisplayOptions = {},
): Child[] {
  const parser = new DisplayParser({ strict: true, ...options }).write(source);
  return partial ? parser.snapshot() : parser.finish();
}

/** Parse to a headless tree with per-repair diagnostics. */
export function parseDisplayWithDiagnostics(
  source: string,
  options: DisplayOptions = {},
) {
  const parser = new DisplayParser(options).write(source);
  return {
    tree: parser.finish(),
    repairs: parser.repairs,
    diagnostics: parser.diagnostics,
  };
}
