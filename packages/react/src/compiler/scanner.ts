import { Parser } from "acorn";
import jsx from "acorn-jsx";
export const JS = Parser.extend(jsx());
export const options = { ecmaVersion: "latest" as const };
// The cursor is parked before an unfinished token. Acorn handles nested templates,
// comments, regex literals and embedded JSX without treating their braces as DIL.
export function brace(s: string, start: number) {
  const directive =
    s
      .slice(start + 1)
      .match(
        /^(?:@body\s+|#(?:each|if)\s+|:else(?:\s+if\s+)?|\/(?:if|each))/,
      )?.[0] ?? "";
  const base = start + 1 + directive.length;
  let depth = 1;
  try {
    for (const t of JS.tokenizer(s.slice(base), options)) {
      if (t.type.label === "{" || t.type.label === "${") depth++;
      if (t.type.label === "}" && !--depth) return base + t.start;
    }
  } catch {
    /* Incomplete token. Retry only this token on the next push. */
  }
  return -1;
}
export function tagEnd(s: string, start: number) {
  let quote = "";
  for (let i = start + 1; i < s.length; i++) {
    const c = s[i];
    if (quote) {
      if (c === "\\") i++;
      else if (c === quote) quote = "";
      continue;
    }
    if (c === "'" || c === '"') quote = c;
    else if (c === "{") {
      i = brace(s, i);
      if (i < 0) return -1;
    } else if (c === ">") return i;
  }
  return -1;
}
