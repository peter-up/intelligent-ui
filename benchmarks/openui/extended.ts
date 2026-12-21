import {
  type StandardName,
  standardCatalog,
  standardNames,
  standardSlots,
} from "@intelligent-ui/react/protocol";
import { catalogId, openLibrary } from "./native";

export type Extra = "openui" | "a2ui";
export function convertExtra(text: string, format: Extra) {
  const ops = text.split("\n").map((x) => JSON.parse(x));
  const ids = new Map<string, string>(
    ops
      .slice(1)
      .map((op, i) => [op.path.split("/")[2], i === 0 ? "root" : "n" + i]),
  );
  const records = ops.slice(1).map((op) => {
    const { type, props, children } = op.value;
    const id = ids.get(op.path.split("/")[2]);
    const fields = { ...props };
    if (children) fields.children = children;
    for (const [k] of standardSlots(type)) {
      const v = fields[k];
      if (v != null)
        fields[k] = Array.isArray(v)
          ? v.map((key) => ids.get(key))
          : ids.get(v);
    }
    return { id, component: type, ...fields };
  });
  if (format === "a2ui")
    return [
      { version: "1.0", createSurface: { surfaceId: "main", catalogId } },
      {
        version: "1.0",
        updateComponents: { surfaceId: "main", components: records },
      },
    ]
      .map((m) => JSON.stringify(m))
      .join("\n");
  return records
    .map((r) => {
      const args = standardCatalog[r.component as StandardName].props.map(
        ([k, t]) => {
          const value = r[k];
          if (value === undefined) return "null";
          if (t.t === "ref") return value;
          if (t.t === "refs" || k === "children")
            return "[" + value.join(", ") + "]";
          return JSON.stringify(value);
        },
      );
      while (args.at(-1) === "null") args.pop();
      return r.id + " = " + r.component + "(" + args.join(", ") + ")";
    })
    .join("\n");
}
export function extraPrompt(format: Extra, examples: string[]) {
  const instruction =
    "Produce one complete screen with realistic sample content covering every numbered requirement. Use only the case-sensitive catalog. All required fields must be present. Use exact enum values and no surrounding prose.";
  const slots = standardNames.flatMap((name) =>
    standardSlots(name).map(
      ([k, t]) => name + "." + k + (t.t === "ref" ? "" : "[]"),
    ),
  );
  if (format === "openui")
    return openLibrary.prompt({
      additionalRules: [
        instruction,
        "Use static components. No tools, functions, data queries, actions or state. Component fields use unquoted variable references, not string IDs. The following fields are component references ([] means an array of references): " +
          slots.join(", "),
      ],
      examples: examples.map((x) => convertExtra(x, "openui")),
    });
  const defs = standardNames
    .map((name) => {
      const def = standardCatalog[name];
      const fields = def.props.map(([k, t]) => {
        const type = t.enum
          ? t.enum.map((x) => JSON.stringify(x)).join("|")
          : t.t === "refs" || k === "children"
            ? "id[]"
            : t.t === "ref"
              ? "id"
              : t.t;
        return k + (t.req ? "" : "?") + ": " + type;
      });
      return name + " {" + fields.join(", ") + "} — " + def.desc;
    })
    .join("\n");
  const syntax =
    "Use A2UI v1.0 JSONL. Output exactly two JSON objects, one per line, no prose or fences. First write " +
    JSON.stringify({
      version: "1.0",
      createSurface: { surfaceId: "main", catalogId },
    }) +
    '. Then write {"version":"1.0","updateComponents":{"surfaceId":"main","components":[...]}}. Each component is a flat object with a unique string id, a component name in "component", and its fields directly on that object. The Card root has id "root". Use string ids for references and arrays of string ids for lists of references. No data bindings, functions or external calls. Omit unused optional fields (marked ?).';
  return [
    instruction,
    syntax,
    defs,
    "Example (dashboard):",
    convertExtra(examples[0], format),
    "Example (form):",
    convertExtra(examples[1], format),
  ].join("\n\n");
}
