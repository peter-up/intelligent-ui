/** Data only. These rules never receive a view, an event handler or executable source. */
export interface NormalizationRules {
  aliases?: Readonly<Record<string, string>>;
  /** @deprecated Prefer declaring conversions in the component schema. */
  coerce?: Readonly<Record<string, "number" | "string">>;
  /** Recover safe decimal integer separators only in a numeric column. */
  numericColumn?: boolean;
  /** Allow literal series data to be recovered against an explicit chart. */
  seriesData?: boolean;
  bareEnums?: Readonly<Record<string, readonly string[]>>;
  enumAliases?: Readonly<
    Record<
      string,
      Readonly<Record<string, string | { value: string; copyTo: string }>>
    >
  >;
  /** Use the component default only for an invalid enum on a single data series. */
  singleChildDefault?: { field: string; child: string; value: string };
  textFromChildren?: string;
  /** Recover an empty chart followed by its data, or a single select with orphan options. */
  adjacentData?: {
    owners: readonly string[];
    child: string;
    kind: "series" | "options";
  };
  /** Use a single matching series when the required values prop is missing. */
  valuesFromSeries?: string;
  /** In a single-input field, lift trailing fields of the same type to its parent. */
  liftNested?: { parents: readonly string[]; inputs: readonly string[] };
  /** Unknown, attribute-free Display containers permitted around this single component. */
  transparentWrappers?: readonly string[];
  /** An exact, attribute-free wrapper inside this component. */
  group?: { tag: string; props: Readonly<Record<string, string>> };
}

export type RepairCode =
  | "prop-alias"
  | "coerce"
  | "bare-enum"
  | "numeric-separator"
  | "array-brackets"
  | "enum-alias"
  | "schema-default"
  | "child-text"
  | "nest-data"
  | "request-series"
  | "request-options"
  | "series-values"
  | "lift-nested"
  | "tag-pipe"
  | "tag-space"
  | "unwrap"
  | "group";
export interface Repair {
  code: RepairCode;
  component: string;
  field: string;
  path: readonly number[];
  line?: number;
  column?: number;
  before: string;
  after: string;
}

const forbidden = new Set([
  "__proto__",
  "prototype",
  "constructor",
  "bind",
  "children",
  "key",
]);
function valid(name: string) {
  return (
    /^[a-zA-Z][\w-]*$/.test(name) && !forbidden.has(name) && !/^on/i.test(name)
  );
}

export function checkRules(
  rules: NormalizationRules,
  shape: Record<string, unknown>,
) {
  function field(k: string) {
    if (!valid(k) || !Object.hasOwn(shape, k))
      throw Error("Invalid normalization field " + k);
  }
  for (const [from, to] of Object.entries(rules.aliases ?? {})) {
    if (!valid(from) || Object.hasOwn(shape, from))
      throw Error("Invalid prop alias " + from);
    field(to);
  }
  if (rules.valuesFromSeries !== undefined) {
    field("labels");
    field("values");
    if (!valid(rules.valuesFromSeries)) throw Error("Invalid series component");
  }
  if (rules.adjacentData) {
    const { owners, child, kind } = rules.adjacentData;
    if (
      !owners.length ||
      !owners.every(valid) ||
      !valid(child) ||
      owners.includes(child) ||
      !["series", "options"].includes(kind)
    )
      throw Error("Invalid adjacent data rule");
  }
  if (rules.seriesData) {
    field("category");
    field("values");
  }
  if (rules.numericColumn) {
    field("data");
    field("type");
  }
  if (rules.singleChildDefault) field(rules.singleChildDefault.field);
  if (rules.textFromChildren !== undefined) field(rules.textFromChildren);
  for (const name of Object.keys(rules.coerce ?? {})) field(name);
  for (const name of Object.keys(rules.bareEnums ?? {})) field(name);
  for (const [name, map] of Object.entries(rules.enumAliases ?? {})) {
    field(name);
    for (const replacement of Object.values(map)) {
      if (typeof replacement !== "string") field(replacement.copyTo);
      const target =
        typeof replacement === "string" ? replacement : replacement.value;
      if (Object.hasOwn(map, target))
        throw Error("Enum aliases cannot be chained for " + name);
    }
  }
  if (
    rules.transparentWrappers &&
    (!Array.isArray(rules.transparentWrappers) ||
      rules.transparentWrappers.some(
        (tag) =>
          typeof tag !== "string" ||
          !valid(tag) ||
          !/^[A-Z][\w-]{0,60}$/.test(tag),
      ))
  )
    throw Error("Invalid transparent wrapper");
  if (rules.group) {
    if (!valid(rules.group.tag)) throw Error("Invalid grouping tag");
    for (const k of Object.keys(rules.group.props)) field(k);
  }
}
