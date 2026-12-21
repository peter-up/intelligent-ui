import type { Program } from "../protocol";
import { brace, tagEnd } from "./scanner";
import { block, emit } from "./ast";
import { JavaScriptCompiler } from "./javascript";
const str = JSON.stringify;
import { MAX_SOURCE_LENGTH } from "../protocol";
export { MAX_SOURCE_LENGTH };
export class Compiler {
  private source = "";
  private cursor = 0;
  private text = "";
  private inline: string[] = [];
  private stack = [block("root", 0, "[", "]")];
  private pool = new Map<string, number>();
  private fallback: string[] = [];
  private body: string[] = [];
  private names = new Set<string>();
  private diagnostics: string[] = [];
  private last?: Program;
  private final = false;
  readonly stats = { tokens: 0, cacheHits: 0, lowered: 0, committed: 0 };
  private readonly js = new JavaScriptCompiler(this.stats);
  get ast() {
    return this.stack[0];
  }
  private top() {
    return this.stack.at(-1)!;
  }
  private add(kind: string, code: string) {
    this.top().children.push({
      ...block(kind, this.cursor, "", ""),
      end: this.cursor,
      code,
    });
  }
  private enter(kind: string, open: string, close: string) {
    if (this.stack.length > 70) throw Error("Component nesting is too deep");
    const n = block(kind, this.cursor, open, close);
    this.top().children.push(n);
    this.stack.push(n);
  }
  private pop() {
    const n = this.stack.pop()!;
    n.end = this.cursor;
    emit(n);
  }
  private close(name: string) {
    const index = this.stack.findLastIndex((n) => n.kind === name);
    if (index < 1) {
      this.warn("Ignored misplaced closing tag " + name);
      return;
    }
    while (this.stack.length - 1 > index) {
      this.warn("Completed missing " + this.top().kind);
      this.pop();
    }
    this.pop();
  }
  private warn(msg: string) {
    if (this.diagnostics.length < 64)
      this.diagnostics.push(this.cursor + " · " + msg.slice(0, 160));
  }
  private constant(s: string) {
    if (!this.pool.has(s)) this.pool.set(s, this.pool.size);
    return `__pool[${this.pool.get(s)}]`;
  }
  private segment() {
    if (this.text) {
      this.inline.push(this.constant(this.text));
      if (this.text.trim()) this.fallback.push(this.text.trim());
      this.text = "";
    }
  }
  private flush() {
    if (this.stack.length === 1) {
      if (this.inline.length || this.text.trim()) {
        this.segment();
        this.add("markdown", `__h("markdown",null,${this.inline.join(",")})`);
        this.inline = [];
      }
    } else if (this.text.trim()) {
      this.add(
        "text",
        this.constant(this.text.replace(/^\s*\n\s*|\s*\n\s*$/g, "")),
      );
      this.fallback.push(this.text.trim());
    }
    this.text = "";
  }
  private attrs(input: string) {
    const pairs = [];
    while (input.trim()) {
      const m = input.match(/^\s*([:\w-]+)\s*(=)?\s*/);
      if (!m) throw Error("Invalid attribute syntax");
      input = input.slice(m[0].length);
      let v = "true";
      if (m[2]) {
        if (input[0] === "{") {
          const end = brace(input, 0);
          if (end < 0) throw Error("Unclosed attribute");
          v = this.js.lower(input.slice(1, end));
          input = input.slice(end + 1);
        } else {
          const a = input.match(
            /^(?:"((?:\\.|[^"\\])*)"|'((?:\\.|[^'\\])*)'|([^\s]+))/,
          );
          if (!a) throw Error("Missing attribute value");
          v =
            a[3] && /^(true|false|-?(?:0|[1-9]\d*)(?:\.\d+)?)$/.test(a[3])
              ? a[3]
              : this.constant(a[1] ?? a[2] ?? a[3]);
          input = input.slice(a[0].length);
        }
      }
      pairs.push(str(m[1]) + ":" + v);
    }
    return "{" + pairs.join(",") + "}";
  }
  private expression(expr: string) {
    if (this.text.endsWith("$")) this.text = this.text.slice(0, -1);
    if (
      this.stack.length === 1 &&
      expr &&
      !/^[@#:/]/.test(expr) &&
      !expr.includes("<")
    ) {
      this.segment();
      this.inline.push(this.js.lower(expr));
      return;
    }
    this.flush();
    if (expr.startsWith("@body "))
      this.body.push(this.js.statement(expr.slice(6)));
    else if (expr.startsWith("#if "))
      this.enter("if", `(${this.js.lower(expr.slice(4))}?[`, "]:null)");
    else if (expr.startsWith(":else")) {
      const b = this.top();
      if (b.kind !== "if" || b.close === "])") throw Error("Unexpected else");
      const condition = expr.startsWith(":else if ")
        ? this.js.lower(expr.slice(9))
        : "";
      b.open +=
        b.children.map(emit).join(",") +
        "]:" +
        (condition ? condition + "?" : "") +
        "[";
      b.children = [];
      if (!condition) b.close = "])";
    } else if (expr.startsWith("#each ")) {
      const m = expr.match(
        /^#each\s+(.+)\s+as\s+([a-zA-Z_$][\w$]*(?:\s*,\s*[a-zA-Z_$][\w$]*)?)$/s,
      );
      if (!m) throw Error("Missing as in each block");
      this.enter("each", `${this.js.lower(m[1])}.map((${m[2]})=>[`, "])");
    } else if (/^\/(if|each)$/.test(expr)) this.close(expr.slice(1));
    else if (expr) this.add("expression", this.js.lower(expr));
  }
  push(chunk: string, done = false): Program {
    if (this.final) throw Error("Compilation session has ended");
    if (this.source.length + chunk.length > MAX_SOURCE_LENGTH)
      throw Error("Response exceeds the length limit");
    if (!chunk && !done && this.last) return this.last;
    this.source += chunk;
    const s = this.source;
    let pending = "";
    while (this.cursor < s.length) {
      const i = this.cursor,
        c = s[i];
      let end = i;
      this.stats.tokens++;
      try {
        if (
          !done &&
          s.length - i <= 4 &&
          ["%%js", "</", "```"].some((x) => x.startsWith(s.slice(i)))
        )
          break;
        if (c === "`") {
          const ticks = s.startsWith("```", i) ? "```" : "`";
          const at = s.indexOf(ticks, i + ticks.length);
          if (at < 0) {
            pending = s.slice(i) + ticks;
            break;
          }
          end = at + ticks.length - 1;
          this.text += s.slice(i, end + 1);
        } else if (s.startsWith("%%js", i)) {
          const at = s.indexOf("%%", i + 4);
          if (at < 0) break;
          end = at + 1;
          this.flush();
          this.body.push(this.js.statement(s.slice(i + 4, at)));
        } else if (c === "<" && /^<\/?[A-Za-z]/.test(s.slice(i, i + 3))) {
          end = tagEnd(s, i);
          if (end < 0) break;
          const m = s
            .slice(i + 1, end)
            .match(/^(\/?)([\w-]+)([\s\S]*?)\s*(\/?)$/)!;
          const name = m[2];
          if (name === "html" && !m[1] && !m[4]) {
            const at = s.indexOf("</html>", end + 1);
            if (at < 0) break;
            this.flush();
            this.names.add(name);
            this.add(
              name,
              `__h("html",{source:${this.constant(s.slice(end + 1, at))}})`,
            );
            end = at + 6;
          } else {
            this.flush();
            if (m[1]) this.close(name);
            else {
              const attrs = this.attrs(m[3]);
              this.names.add(name);
              this.enter(
                name,
                `__h(${this.js.declared.has(name) && /^[A-Z]/.test(name) ? name : str(name)},${attrs},`,
                ")",
              );
              if (m[4]) this.pop();
            }
          }
        } else if (c === "{") {
          end = brace(s, i);
          if (end < 0) {
            if (done && s.indexOf("\n", i) > i) {
              this.warn("Skipped unclosed expression");
              this.cursor = s.indexOf("\n", i) + 1;
              continue;
            }
            break;
          }
          this.expression(s.slice(i + 1, end).trim());
        } else this.text += c;
      } catch (err) {
        this.warn((err as Error).message);
      }
      this.cursor = end + 1;
    }
    this.stats.committed = this.cursor;
    this.final = done;
    return this.snapshot(pending, done);
  }

  private snapshot(pending: string, done: boolean): Program {
    const s = this.source;
    const recoveryDiagnostics = [...this.diagnostics];
    if (this.cursor < s.length)
      recoveryDiagnostics.push(
        done ? "Incomplete syntax" : "Waiting for incomplete syntax",
      );
    for (const n of this.stack.slice(1))
      recoveryDiagnostics.push("Auto-closed " + n.kind);
    // Preview is transactional: keep committed AST nodes and pool indices immutable.
    const node = this.top(),
      count = node.children.length,
      text = this.text,
      inline = [...this.inline],
      base = this.pool.size,
      lines = this.fallback.length;
    this.text += pending;
    if (
      done &&
      !pending &&
      this.cursor < s.length &&
      !/^(?:\{@|%%js|<html)/.test(s.slice(this.cursor))
    )
      this.text += s.slice(this.cursor);
    this.flush();
    const code = `DIL.render((()=>{const __h=__dil.jsx,__pool=DIL.useConstants(),{get,set,useState,useMemo,useRef,useCallback,useReducer,useEffect,useLayoutEffect,state}=DIL;
${this.body.join("\n;\n")}
;return ${emit(this.ast)};})())`;
    const constants = Object.fromEntries(
      [...this.pool].map(([k, v]) => [v, k]),
    );
    const program = {
      code,
      constants,
      recoveryDiagnostics,
      requiredComponents: [...this.names],
      fallbackMarkdown: this.fallback.join("\n\n"),
    };
    if (!done) {
      node.children.length = count;
      this.text = text;
      this.inline = inline;
      this.fallback.length = lines;
      for (let i = base; i < Object.keys(constants).length; i++)
        this.pool.delete(constants[i]);
    }
    this.last = program;
    return program;
  }
}
export function compile(source: string, partial = false) {
  return new Compiler().push(source, !partial);
}
