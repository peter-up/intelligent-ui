import { z } from "zod";
import { publicComponents, type ComponentEntry } from "./index";

function describeType(schema: z.ZodType): string {
  if (schema.type === "void") return "void";
  const json = z.toJSONSchema(schema, { io: "input", unrepresentable: "any" });
  function describe(s: z.core.JSONSchema.JSONSchema): string {
    if (s.const !== undefined) return JSON.stringify(s.const);
    if (s.enum) return s.enum.join("|");
    if (s.anyOf)
      return s.anyOf
        .map((x) => (typeof x === "boolean" ? "unknown" : describe(x)))
        .join("|");
    if (s.type === "array") {
      const item = s.items;
      return item && typeof item === "object" && !Array.isArray(item)
        ? "Array<" + describe(item) + ">"
        : "array";
    }
    const type = String(s.type ?? "unknown");
    return s.minimum !== undefined || s.maximum !== undefined
      ? type + "[" + (s.minimum ?? "") + ".." + (s.maximum ?? "") + "]"
      : type;
  }
  return describe(json);
}
const references = new WeakMap<ComponentEntry, ReturnType<typeof project>>();
export function describeFields(props: z.ZodObject) {
  return Object.entries(props.shape as Record<string, z.ZodType>).map(
    ([name, schema]) => ({
      name,
      type: describeType(schema),
      required: !schema.safeParse(undefined).success,
    }),
  );
}
function project(entry: ComponentEntry) {
  const {
    name,
    description,
    category,
    example,
    props,
    events,
    binding,
    hiddenProps = [],
  } = entry;
  const fields = describeFields(props).filter(
    ({ name }) => !hiddenProps.includes(name) && (name !== "bind" || !!binding),
  );
  const callbacks = Object.entries(events).map(([key, schema]) => ({
    name: key,
    type: describeType(schema),
  }));
  return {
    name,
    description,
    category,
    example,
    children: entry.children,
    shorthand: entry.shorthand,
    hints: entry.hints,
    prompt: entry.prompt,
    display: entry.display,
    displayAction: entry.displayAction,
    minimalProps: entry.minimalProps,
    compactProps: entry.compactProps,
    displayDescription: entry.displayDescription,
    fields,
    events: callbacks,
    binding,
  };
}
export function reference(entry: ComponentEntry) {
  let result = references.get(entry);
  if (!result) {
    result = project(entry);
    references.set(entry, result);
  }
  return result;
}
export const playgroundExamples = () => publicComponents().map(reference);
export function signature(field: {
  name: string;
  type: string;
  required?: boolean;
}) {
  return field.name + (field.required === false ? "?" : "") + ":" + field.type;
}
