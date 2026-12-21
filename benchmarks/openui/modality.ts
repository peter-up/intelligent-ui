import { parseDisplayWithDiagnostics } from "@intelligent-ui/react/display";
import { standardNames } from "@intelligent-ui/react/protocol";
import type { Mode } from "./daily";

export type Prediction = Mode | "invalid";
export function classify(source: string): Prediction {
  try {
    const { tree, diagnostics } = parseDisplayWithDiagnostics(source, {
      components: standardNames,
    });
    if (diagnostics.length || !tree.length) return "invalid";
    const prose = tree.some((n) =>
      typeof n === "string"
        ? !!n.trim()
        : n.type === "markdown" &&
          n.children.some((c) => typeof c === "string" && c.trim()),
    );
    const widget = tree.some(
      (n) => typeof n !== "string" && standardNames.some((k) => k === n.type),
    );
    if (widget) return prose ? "mixed" : "ui";
    return prose ? "markdown" : "invalid";
  } catch {
    return "invalid";
  }
}
