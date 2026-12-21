import { StreamingParser, type ASTNode } from "@mdocui/core";
import { parseDisplay } from "@intelligent-ui/react/display";
import { evaluate } from "../../third_party/generative-ui-bench/protocols/jsonrender/validator";
import { parseOpen, parseA2 } from "../openui/native";
import { names, schemas, type Format } from "../openui/catalog";

// Protocol diagnostics are format-specific and never gate rendering.
export function diagnostic(format: Format, source: string): string {
  if (!source.trim()) return "empty";
  try {
    switch (format) {
      case "display":
        if (
          !parseDisplay(source, false, { components: names, strict: true })
            .length
        )
          return "empty";
        break;
      case "mdocui": {
        const parser = new StreamingParser({ knownTags: new Set(names) });
        parser.write(source);
        parser.flush();
        const issue = parser.getMeta().errors[0];
        if (issue) return issue.code;
        const check = (ns: ASTNode[]): boolean =>
          ns.every(
            (n) =>
              n.type === "prose" ||
              (!!schemas.get(n.name)?.safeParse(n.props).success &&
                check(n.children)),
          );
        if (!parser.getNodes().length) return "empty";
        if (!check(parser.getNodes())) return "props";
        break;
      }
      case "openui":
        parseOpen(source);
        break;
      case "a2ui":
        parseA2(source);
        break;
      case "json-render": {
        const result = evaluate(source);
        if (!result.complete) return result.errs[0]?.cls ?? "invalid";
        break;
      }
    }
    return "";
  } catch (e) {
    const msg = (e as Error).message;
    return /^[\w-]{1,48}$/.test(msg) ? msg : "invalid";
  }
}
