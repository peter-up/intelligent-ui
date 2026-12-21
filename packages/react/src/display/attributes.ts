import JSON5 from "json5";
const reserved = new Set([
  "__proto__",
  "constructor",
  "prototype",
  "bind",
  "children",
]);
const incomplete = Error("Incomplete tag");

// Scan strings and nested literal objects. No JS parser or evaluator is used.
function endValue(s: string, i: number) {
  const start = s[i];
  let quote = start === "{" ? "" : start,
    depth = 1;
  for (i++; i < s.length; i++) {
    const c = s[i];
    if (quote) {
      if (c === "\\") i++;
      else if (c === quote) {
        if (start !== "{") return i + 1;
        quote = "";
      }
    } else if (c === '"' || c === "'") quote = c;
    else if (c === "{") {
      if (++depth > 70) throw Error("Attribute nesting is too deep");
    } else if (c === "}" && !--depth) return i + 1;
  }
  throw incomplete;
}

function literal(raw: string) {
  try {
    // The common path is a quoted label with no escapes.
    if (/^"[^"\\\u0000-\u001f]*"$/.test(raw)) return raw.slice(1, -1);
    return JSON5.parse(raw, (key, value) => {
      if (
        reserved.has(key) ||
        (typeof value === "number" && !Number.isFinite(value))
      )
        throw Error();
      return value;
    });
  } catch {
    throw Error(
      "Display attributes must be strings, numbers, booleans or static arrays or objects",
    );
  }
}
// The failed literal must be a flat list of decimal integers. Never rewrite
// quoted text, identifiers, executable expressions or unsafe numbers.
function separatedIntegers(raw: string) {
  if (!raw.includes("_") || !raw.startsWith("[") || !raw.endsWith("]")) return;
  const values: number[] = [];
  for (const item of raw.slice(1, -1).split(",")) {
    const token = item.trim();
    if (!/^-?(?:0|[1-9](?:_?[0-9])*)$/.test(token)) return;
    const n = Number(token.replaceAll("_", ""));
    if (!Number.isSafeInteger(n)) return;
    values.push(n);
  }
  return values;
}
export function readTag(
  s: string,
  allowEnum?: (key: string, value: string) => boolean,
  onSeparatedData?: (raw: string) => void,
  recoverValues?: (raw: string) => number[] | undefined,
) {
  let recoveredData: string | undefined;
  const match = /^<[A-Za-z][\w-]*/.exec(s)!;
  let i = match[0].length;
  const props: Record<string, unknown> = Object.create(null);
  function space() {
    while (i < s.length && /\s/.test(s[i])) i++;
  }
  for (;;) {
    space();
    if (i === s.length || (i === s.length - 1 && s[i] === "/"))
      throw incomplete;
    if (s.startsWith("/>", i) || s[i] === ">") {
      if (recoveredData !== undefined) {
        if (props.type !== "number")
          throw Error("Separated integers require a numeric column");
        onSeparatedData!(recoveredData);
      }
      return props;
    }
    const attr = /^[a-zA-Z][\w-]*/.exec(s.slice(i))?.[0];
    if (!attr)
      throw Error("Dynamic attributes are unavailable in display mode");
    i += attr.length;
    space();
    if (i === s.length) throw incomplete;
    if (reserved.has(attr) || /^on/i.test(attr))
      throw Error(
        "Bindings and event handlers are unavailable in display mode",
      );
    if (Object.hasOwn(props, attr)) throw Error("Duplicate attribute " + attr);
    if (s[i] !== "=") {
      props[attr] = true;
      continue;
    }
    i++;
    space();
    if (i === s.length) throw incomplete;
    const at = i;
    if (s[i] === "{" || s[i] === "'" || s[i] === '"') {
      i = endValue(s, i);
      const raw = s[at] === "{" ? s.slice(at + 1, i - 1) : s.slice(at, i);
      // A valid literal (including true, false and null) always wins over an enum.
      try {
        props[attr] = literal(raw);
      } catch (error) {
        if (s[at] !== "{") throw error;
        const token = raw.trim();
        if (allowEnum?.(attr, token)) props[attr] = token;
        else if (attr === "values" && recoverValues) {
          const values = recoverValues(token);
          if (!values) throw error;
          props[attr] = values;
        } else {
          const numbers =
            onSeparatedData && attr === "data"
              ? separatedIntegers(token)
              : undefined;
          if (!numbers) throw error;
          props[attr] = numbers;
          recoveredData = token;
        }
      }
    } else {
      while (i < s.length && !/[\s/>]/.test(s[i])) i++;
      if (i === s.length) throw incomplete;
      props[attr] = literal(s.slice(at, i));
    }
  }
}
