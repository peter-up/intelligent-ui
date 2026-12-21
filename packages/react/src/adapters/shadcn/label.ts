import { str } from "../../renderer/props";

// A single pass over human-readable labels only. Do not feed the result to
// a markup parser or use it for keys, submitted values, URLs or action names.
const entities: Readonly<Record<string, string>> = {
  amp: "&",
  quot: '"',
  apos: "'",
  lt: "<",
  gt: ">",
  nbsp: "\u00a0",
};
export function displayLabel(value: unknown): string {
  const text = str(value);
  if (!text.includes("&")) return text;
  return text.replace(
    /&(amp|quot|apos|lt|gt|nbsp|#(?:\d{1,7}|[xX][\da-fA-F]{1,6}));/g,
    (original, token: string) => {
      if (token[0] !== "#") return entities[token];
      const code =
        token[1] === "x" || token[1] === "X"
          ? parseInt(token.slice(2), 16)
          : Number(token.slice(1));
      // Keep malformed, control and arbitrary numeric examples literal.
      return [10, 34, 38, 39, 60, 62, 160].includes(code)
        ? String.fromCharCode(code)
        : original;
    },
  );
}
