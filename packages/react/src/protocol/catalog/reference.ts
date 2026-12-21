import { z } from "zod";
import { publicComponents, type ComponentEntry } from "./index";

function describeType(schema: z.ZodType, model = false): string {
  if (schema.type === "void") return "void";
  const json = z.toJSONSchema(schema, { io: "input", unrepresentable: "any" });
  function describe(s: z.core.JSONSchema.JSONSchema): string {
    if (s.const !== undefined) return JSON.stringify(s.const);
    if (s.enum) return s.enum.join("|");
    if (s.anyOf)
      return s.anyOf
        .map((x) => (typeof x === "boolean" ? "unknown" : describe(x)))
        .join("|");
    if (model && Array.isArray(s.type)) return s.type.join("|");
    if (model && s.format === "date") return '"YYYY-MM-DD"';
    if (model && s.type === "object" && s.properties) {
      const props = Object.entries(s.properties).map(
        ([k, v]) =>
          k +
          (s.required?.includes(k) ? ":" : "?:") +
          (typeof v === "boolean" ? "unknown" : describe(v)),
      );
      return "{" + props.join(",") + "}";
    }
    if (s.type === "array") {
      if (model && s.prefixItems && s.items === false)
        return (
          "[" +
          s.prefixItems
            .map((v) => (typeof v === "boolean" ? "unknown" : describe(v)))
            .join(",") +
          "]"
        );
      const item = s.items;
      if (!item || typeof item !== "object" || Array.isArray(item))
        return "array";
      const type = describe(item);
      if (!model) return "Array<" + type + ">";
      return (
        (item.anyOf || item.enum || Array.isArray(item.type)
          ? "(" + type + ")"
          : type) + "[]"
      );
    }
    const type = String(s.type ?? "unknown");
    if (
      model &&
      s.type === "integer" &&
      s.maximum === Number.MAX_SAFE_INTEGER &&
      s.minimum === 1
    )
      return "positive integer";
    return s.minimum !== undefined || s.maximum !== undefined
      ? type + "[" + (s.minimum ?? "") + ".." + (s.maximum ?? "") + "]"
      : type;
  }
  return describe(json);
}
const references = new WeakMap<ComponentEntry, ReturnType<typeof project>>();
export function describeFields(
  props: z.ZodObject,
  types?: ComponentEntry["promptTypes"],
) {
  return Object.entries(props.shape as Record<string, z.ZodType>).map(
    ([name, schema]) => {
      const type = describeType(schema);
      const recommended =
        types && Object.hasOwn(types, name) ? (types[name] ?? schema) : schema;
      const promptType = describeType(recommended, true);
      return {
        name,
        type,
        required: !schema.safeParse(undefined).success,
        ...(promptType === type ? {} : { promptType }),
      };
    },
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
  const fields = describeFields(props, entry.promptTypes).filter(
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

export function promptSignature(field: {
  name: string;
  type: string;
  required?: boolean;
  promptType?: string;
}) {
  return signature({ ...field, type: field.promptType ?? field.type });
}
