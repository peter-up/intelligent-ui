import { transformSync } from "esbuild";
import { JS, options } from "./scanner";
const str = JSON.stringify;
// Each stream owns its declaration scope and expression cache.
export class JavaScriptCompiler {
  private cache = new Map<string, string>();
  readonly declared = new Set<string>();
  constructor(private stats: { cacheHits: number; lowered: number }) {}
  lower(js: string, statement = false) {
    const key = (statement ? "s" : "e") + js;
    let value = this.cache.get(key);
    if (value !== undefined) {
      this.stats.cacheHits++;
      return value;
    }
    const source = statement ? js : "(" + js + "\n)";
    const parsed = JS.parse(source, options);
    if (statement) {
      const names = parsed.body.flatMap((d) =>
        d.type === "VariableDeclaration"
          ? d.declarations.flatMap((v) =>
              v.id.type === "Identifier"
                ? [v.id.name]
                : v.id.type === "ArrayPattern"
                  ? v.id.elements.flatMap((i) =>
                      i?.type === "Identifier" ? [i.name] : [],
                    )
                  : [],
            )
          : d.type === "FunctionDeclaration"
            ? [d.id?.name ?? ""]
            : [],
      );
      if (names.some((n) => this.declared.has(n)))
        throw Error("Duplicate declaration " + names.join(","));
      names.forEach((n) => this.declared.add(n));
    }
    // Ordinary JS already runs on QuickJS. Lower only JSX-bearing fragments.
    if (/<[A-Za-z>]/.test(source)) {
      const result = transformSync(statement ? source : "__value=" + source, {
        loader: "jsx",
        jsxFactory: "__dil.jsx",
        jsxFragment: "__dil.Fragment",
        target: "es2022",
        legalComments: "none",
      }).code;
      value = statement
        ? result
        : "(" +
          result
            .trim()
            .replace(/^__value\s*=\s*/, "")
            .replace(/;$/, "") +
          ")";
    } else value = source;
    if (!statement) this.cache.set(key, value);
    this.stats.lowered++;
    return value;
  }
  statement(js: string) {
    const named = js.replace(
      /(const|let)\s*\[\s*([\w$]+)\s*,\s*([\w$]+)\s*\]\s*=\s*(?:DIL\.)?useState\(/g,
      (_, decl, key, set) => `${decl} [${key},${set}]=DIL.named(${str(key)},`,
    );
    return this.lower(named, true);
  }
}
